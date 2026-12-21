import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Failure } from './errorCodes.ts'
import { failureOfContractProblem } from './steps.ts'
import type { ContractProblemRecord } from './steps.ts'
import { displayPath, repoRoot } from './technologyFolder.ts'
import type { TechnologyFolder } from './technologyFolder.ts'

export type ToolRun = { status: number; output: string }

const ansiEscape = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')

export function binary(name: string) {
  return join(repoRoot, 'node_modules/.bin', name)
}

export function runTool(
  command: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv = {},
): ToolRun {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: undefined, FORCE_COLOR: '0', ...env },
    maxBuffer: 64 * 1024 * 1024,
  })
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.replace(ansiEscape, '')
  return { status: result.status ?? 1, output }
}

export function meaningfulLines(output: string, limit = 8): string[] {
  return output
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0)
    .slice(0, limit)
}

export function cacheDirOf(folder: TechnologyFolder) {
  const dir = join(repoRoot, 'node_modules/.cache/verify-tech', folder.id)
  mkdirSync(dir, { recursive: true })
  return dir
}

export function typecheckFolder(
  folder: TechnologyFolder,
  files: readonly string[],
): Failure | null {
  const cache = cacheDirOf(folder)
  const config = join(cache, 'tsconfig.json')
  writeFileSync(
    config,
    `${JSON.stringify(
      {
        extends: join(repoRoot, 'tsconfig.app.json'),
        compilerOptions: {
          incremental: true,
          tsBuildInfoFile: join(cache, 'tsconfig.tsbuildinfo'),
        },
        include: [],
        files,
      },
      null,
      2,
    )}\n`,
  )
  const { status, output } = runTool(binary('tsc'), ['-p', config, '--pretty', 'false'])
  if (status === 0) return null
  const errors = meaningfulLines(output, 20).filter((line) => line.includes('error TS'))
  const [first = meaningfulLines(output)[0] ?? 'tsc failed'] = errors
  return {
    code: 'E-TYPECHECK',
    where: first.split('(')[0] ?? folder.id,
    message: first.replace(`${repoRoot}/`, ''),
    details: errors.slice(1, 6).map((line) => line.replace(`${repoRoot}/`, '')),
  }
}

export function lintFolder(folder: TechnologyFolder): Failure | null {
  const { status, output } = runTool(binary('oxlint'), ['--deny-warnings', folder.dir])
  if (status === 0) return null
  const lines = meaningfulLines(output, 12)
  return {
    code: 'E-LINT',
    where: displayPath(folder.dir),
    message: lines[0] ?? 'oxlint failed',
    details: lines.slice(1),
  }
}

export function formatFolder(folder: TechnologyFolder): Failure | null {
  const { status, output } = runTool(binary('prettier'), ['--check', folder.dir])
  if (status === 0) return null
  const files = meaningfulLines(output, 20)
    .filter((line) => line.startsWith('[warn] ') && !line.includes('Code style issues'))
    .map((line) => line.replace('[warn] ', ''))
  return {
    code: 'E-FORMAT',
    where: files[0] ?? displayPath(folder.dir),
    message: `${files.length} ${files.length === 1 ? 'file is' : 'files are'} not formatted with prettier`,
    expected: `pnpm exec prettier --write ${displayPath(folder.dir)}`,
    details: files,
  }
}

export type ContractReport = {
  contract: ContractProblemRecord | null
  leak: ContractProblemRecord | null
}

export const contractDirVariable = 'STATE_BENCH_VERIFY_DIR'
export const contractReportVariable = 'STATE_BENCH_VERIFY_REPORT'

export function runContract(folder: TechnologyFolder): {
  contract: Failure | null
  leak: Failure | null
} {
  const report = join(cacheDirOf(folder), 'contract.json')
  rmSync(report, { force: true })
  const { status, output } = runTool(
    binary('vitest'),
    ['run', '--config', 'scripts/tech/vitest.contract.config.ts'],
    { [contractDirVariable]: folder.dir, [contractReportVariable]: report },
  )
  if (!existsSync(report)) {
    const lines = meaningfulLines(output, 40).filter((line) => /error|Error|FAIL/.test(line))
    return {
      contract: {
        code: 'E-RUNTIME',
        where: displayPath(folder.dir),
        message: `the happy-dom contract run ended with status ${status} and no report`,
        details: lines.slice(0, 8),
      },
      leak: null,
    }
  }
  const parsed = JSON.parse(readFileSync(report, 'utf8')) as ContractReport
  return {
    contract: parsed.contract === null ? null : failureOfContractProblem(parsed.contract),
    leak: parsed.leak === null ? null : failureOfContractProblem(parsed.leak),
  }
}

export function buildProduction(): Failure | null {
  const { status, output } = runTool('pnpm', ['build'])
  if (status === 0) return null
  const lines = meaningfulLines(output, 60).filter((line) => /error|Error/.test(line))
  return {
    code: 'E-BUILD',
    where: 'pnpm build',
    message: lines[0] ?? 'the production build failed',
    details: lines.slice(1, 8),
  }
}

export function chunkFailureOf(id: string, problems: readonly string[]): Failure | null {
  const [first, ...more] = problems
  if (first === undefined) return null
  return {
    code: 'E-CHUNK',
    where: `runner page chunk of ${id}`,
    message: first,
    details: more.slice(0, 7),
  }
}

export function checkChunks(folder: TechnologyFolder): {
  failure: Failure | null
  summary: string
} {
  const { status, output } = runTool('node', ['scripts/check-runner-page.ts', '--tech', folder.id])
  const lines = meaningfulLines(output, 20)
  const summary = lines.find((line) => line.trim().startsWith(`${folder.id}:`))?.trim() ?? ''
  if (status === 0) return { failure: null, summary }
  const problems = lines.length > 0 ? lines : ['the runner page check failed']
  return { failure: chunkFailureOf(folder.id, problems), summary }
}
