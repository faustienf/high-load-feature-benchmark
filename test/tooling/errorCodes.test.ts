import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { errorCodes, errorCodeTable, verifySteps } from '../../scripts/tech/errorCodes.ts'
import { repoRoot } from '../../scripts/tech/technologyFolder.ts'

const toolSources = ['scripts/tech', 'src/kit/testing']
  .flatMap((dir) =>
    readdirSync(join(repoRoot, dir))
      .filter((file) => /\.tsx?$/.test(file) && file !== 'errorCodes.ts')
      .map((file) => readFileSync(join(repoRoot, dir, file), 'utf8')),
  )
  .join('\n')

describe('error codes', () => {
  it('keeps codes unique, upper case and in step order', () => {
    const codes = errorCodes.map(({ code }) => code)
    expect(new Set(codes).size).toBe(codes.length)
    for (const code of codes) expect(code).toMatch(/^E-[A-Z]+(?:-[A-Z]+)*$/)
    const steps = errorCodes.map(({ step }) => step)
    expect(steps).toEqual([...steps].sort((left, right) => left - right))
    for (const step of steps) expect(verifySteps[step]).toBeDefined()
  })

  it('gives every code a meaning and a fix written as sentences', () => {
    for (const { code, meaning, fix } of errorCodes) {
      expect(meaning, code).toMatch(/^[A-Za-z].+\.$/)
      expect(fix, code).toMatch(/^[A-Za-z].+\.$/)
    }
  })

  it('raises every code somewhere in the tooling', () => {
    const contractChecks = [
      'hooks',
      'runtime',
      'views',
      'wasted',
      'kinds',
      'side-effects',
      'recomputes',
      'leak',
    ]
    for (const check of contractChecks) expect(toolSources, check).toContain(`check: '${check}'`)
    for (const { code } of errorCodes) {
      expect(toolSources, code).toContain(`'${code}'`)
    }
  })

  it('prints one Markdown row per code', () => {
    const rows = errorCodeTable().split('\n')
    expect(rows).toHaveLength(errorCodes.length + 2)
    expect(rows[0]).toBe('| Code | Step | Meaning | Fix |')
    expect(rows[2]).toMatch(/^\| `E-USAGE` \| 0 \|/)
  })
})
