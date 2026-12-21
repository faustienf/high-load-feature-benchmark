import { describe, expect, it } from 'vitest'
import countsGolden from '../../test/golden/counts.json' with { type: 'json' }
import {
  gateCells,
  goldenRows,
  goldenRowsFor,
  goldenRunsAt,
  hasGoldenRow,
  readGoldenCounts,
  recordOnlyRows,
} from './goldenCounts.ts'

const golden = readGoldenCounts(countsGolden)

const everyCell = [
  { users: 100, scale: 1 },
  { users: 400, scale: 1 },
  { users: 400, scale: 2 },
  { users: 400, scale: 3 },
  { users: 400, scale: 4 },
  { users: 1600, scale: 1 },
]

describe('golden rows of a technology', () => {
  it('maps the reference to the rows whose recomputes equal the reference everywhere', () => {
    expect(goldenRowsFor('reference', golden)).toEqual(['reatom', 'jotai'])
  })

  it('maps a technology to the golden row of its id, and a new one to none', () => {
    expect(goldenRowsFor('zustand', golden)).toEqual(['zustand'])
    expect(goldenRowsFor('mobx', golden)).toEqual([])
    expect(goldenRowsFor('zustand-variant', golden)).toEqual([])
  })

  it('holds no technology to a row that only records the legacy port', () => {
    expect(recordOnlyRows).toEqual(['tanstack-query'])
    expect(goldenRowsFor('tanstack-query', golden)).toEqual([])
    expect(hasGoldenRow('tanstack-query')).toBe(false)
    expect(goldenRowsFor('reference', golden)).not.toContain('tanstack-query')
  })

  it('lists the golden rows the runner page names without loading the golden file', () => {
    const rows = [...new Set(golden.runs.map(({ row }) => row))]
    expect([...goldenRows].sort()).toEqual(rows.sort())
    for (const id of [...rows, 'reference', 'mobx', 'zustand-variant']) {
      expect(hasGoldenRow(id), id).toBe(goldenRowsFor(id, golden).length > 0)
    }
  })

  it('gates every technology on every cell that a golden row counted', () => {
    expect(gateCells(golden)).toEqual(everyCell)
  })

  it('compares a cell with the golden rows of the technology that counted it', () => {
    const rowsAt = (technology: string, users: number, scale: number) =>
      goldenRunsAt(technology, { users, scale }, golden).map(({ row }) => row)
    expect(rowsAt('reference', 400, 2)).toEqual(['reatom', 'jotai'])
    expect(rowsAt('redux', 400, 1)).toEqual(['redux'])
    expect(rowsAt('redux', 400, 2)).toEqual([])
    expect(rowsAt('redux', 1600, 1)).toEqual(['redux'])
    expect(rowsAt('tanstack-query', 400, 1)).toEqual([])
    expect(rowsAt('mobx', 400, 1)).toEqual([])
  })

  it('reads the golden scenario at CPU x1 only', () => {
    expect(golden.scenario).toEqual({
      durationMs: 30_000,
      startScoreRate: 50,
      endScoreRate: 500,
      cpuSlowdown: 1,
    })
  })
})
