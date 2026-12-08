import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { errorCodes, errorCodeTable } from '../../scripts/tech/errorCodes.ts'
import { repoRoot } from '../../scripts/tech/technologyFolder.ts'

const skillFile = '.agents/skills/add-technology/SKILL.md'
const agentDocs = [
  'AGENTS.md',
  'docs/contract.md',
  'docs/fairness.md',
  'docs/design-system.md',
  'docs/harness.md',
  'docs/results-format.md',
  skillFile,
]
const skillSections = [
  'Hard rules',
  'Inputs',
  'Steps',
  'Concept mapping',
  'Reference ports by family',
  'Checklist',
  'Error codes',
  'When the library cannot express something idiomatically',
  'Done when',
]
const filesThatHideAgentsMd = ['.cursorrules', '.rules', '.github/copilot-instructions.md']
const repoPathPattern = /^(?:src|scripts|test|e2e|docs|results|\.agents|\.claude)\/[\w./-]+$/

function readRepoFile(file: string) {
  return readFileSync(join(repoRoot, file), 'utf8')
}

function lineCount(text: string) {
  return text.trimEnd().split('\n').length
}

function tableCells(row: string) {
  return row
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim())
}

function errorCodeRows(markdown: string) {
  return markdown
    .split('\n')
    .filter((line) => line.startsWith('| `E-'))
    .map(tableCells)
}

function backtickedRepoPaths(markdown: string) {
  return [...markdown.matchAll(/`([^`\s]+)`/g)]
    .map(([, token]) => (token ?? '').replace(/\/$/, ''))
    .filter((token) => repoPathPattern.test(token))
}

describe('agent docs', () => {
  it('quotes the error code table of scripts/tech/errorCodes.ts in docs/contract.md', () => {
    const contract = readRepoFile('docs/contract.md')
    expect(contract).toMatch(/^\| Code +\| Step +\| Meaning +\| Fix +\|$/m)
    expect(errorCodeRows(contract)).toEqual(errorCodeRows(errorCodeTable()))
  })

  it('keeps AGENTS.md short and CLAUDE.md a pointer to it', () => {
    expect(lineCount(readRepoFile('AGENTS.md'))).toBeLessThanOrEqual(150)
    expect(readRepoFile('CLAUDE.md')).toBe('@AGENTS.md\n')
  })

  it('commits no file that makes an agent skip AGENTS.md', () => {
    for (const file of filesThatHideAgentsMd)
      expect(existsSync(join(repoRoot, file)), file).toBe(false)
  })

  it('keeps the add-technology skill short, in its section order, with every error code', () => {
    const skill = readRepoFile(skillFile)
    expect(lineCount(skill)).toBeLessThanOrEqual(180)
    const headings = [...skill.matchAll(/^## (.+)$/gm)].map(([, heading]) => heading)
    expect(headings).toEqual(skillSections)
    for (const { code } of errorCodes) expect(skill, code).toContain(`\`${code}\``)
    for (const command of ['pnpm new-tech', 'pnpm verify:tech']) expect(skill).toContain(command)
  })

  it.each(agentDocs)('names only repository paths that exist in %s', (file) => {
    const missing = backtickedRepoPaths(readRepoFile(file)).filter(
      (path) => !existsSync(join(repoRoot, path)),
    )
    expect(missing).toEqual([])
  })
})
