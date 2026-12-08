// @vitest-environment happy-dom
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { it } from 'vitest'
import type { TechnologyBindings, TechnologyMeta } from '../../src/kit/tech.ts'
import { checkContract, checkRemount } from '../../src/kit/testing/technologyContract.tsx'
import type { ContractProblem } from '../../src/kit/testing/technologyContract.tsx'
import { contractDirVariable, contractReportVariable } from '../../scripts/tech/toolSteps.ts'

type Report = { contract: ContractProblem | null; leak: ContractProblem | null }

function describeError(error: unknown) {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error)
}

async function defaultExportOf(file: string): Promise<unknown> {
  const module: unknown = await import(/* @vite-ignore */ file)
  return typeof module === 'object' && module !== null ? Reflect.get(module, 'default') : undefined
}

async function checkFolder(dir: string): Promise<Report> {
  let bindings: unknown
  let meta: TechnologyMeta
  try {
    meta = (await defaultExportOf(join(dir, 'meta.ts'))) as TechnologyMeta
    bindings = await defaultExportOf(join(dir, 'bindings.tsx'))
  } catch (error) {
    const message = `importing the technology threw ${describeError(error)}`
    return { contract: { check: 'runtime', where: 'import', message }, leak: null }
  }
  const contract = checkContract(bindings, meta)
  if (contract !== null) return { contract, leak: null }
  return { contract: null, leak: checkRemount(bindings as TechnologyBindings) }
}

it('checks the contract of one technology folder', async () => {
  const dir = process.env[contractDirVariable]
  const report = process.env[contractReportVariable]
  if (dir === undefined || report === undefined) {
    throw new Error(`set ${contractDirVariable} and ${contractReportVariable}`)
  }
  writeFileSync(report, JSON.stringify(await checkFolder(dir)))
}, 300_000)
