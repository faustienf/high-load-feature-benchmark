import { describe, expect, it } from 'vitest'
import {
  browserFailureOf,
  judgeGateCounts,
  readGolden,
  smokeFailureOf,
} from '../../scripts/tech/countGate.ts'
import type { JsonReport, RecordedCounts, RecordedRun } from '../../scripts/tech/countGate.ts'
import { gateCells, goldenRunAt } from '../../src/harness/goldenCounts.ts'
import { buildPinnedCounts, isSameCell } from '../../src/harness/pinnedCounts.ts'
import type { CellCounts, GateCell } from '../../src/harness/pinnedCounts.ts'

const golden = readGolden()
const realtimeCell = { users: 400, scale: 1 }

function goldenOf(row: string): RecordedCounts {
  return (cell) => goldenRunAt(row, cell, golden)?.counts ?? null
}

function withTopIds(counts: CellCounts, actual: number): CellCounts {
  return {
    ...counts,
    recomputes: { ...counts.recomputes, topIds: { ...counts.recomputes.topIds, actual } },
  }
}

function changedAt(read: RecordedCounts, at: GateCell, run: RecordedRun): RecordedCounts {
  return (cell, measuredRun) => {
    const counts = read(cell, measuredRun)
    if (counts === null || !isSameCell(cell, at) || measuredRun !== run) return counts
    return withTopIds(counts, counts.recomputes.topIds.actual + 1)
  }
}

function changedEverywhere(read: RecordedCounts, change: (counts: CellCounts) => CellCounts) {
  return (cell: GateCell, run: RecordedRun) => {
    const counts = read(cell, run)
    return counts === null ? null : change(counts)
  }
}

function judge(
  technology: string,
  read: RecordedCounts,
  pinnedFrom: RecordedCounts | null = null,
  isHeldToReference = technology === 'reference',
  isCountedAtRealtimeOnly = false,
) {
  const pinned =
    pinnedFrom === null
      ? null
      : buildPinnedCounts(
          technology,
          golden.scenario,
          gateCells(golden).flatMap((cell) => {
            const counts = pinnedFrom(cell, 'drain')
            return counts === null ? [] : [{ ...cell, counts }]
          }),
        )
  return judgeGateCounts({
    technology,
    isHeldToReference,
    isCountedAtRealtimeOnly,
    golden,
    pinned,
    pinnedFile: 'counts.json',
    read,
  })
}

describe('judging the recorded gate counts', () => {
  it('measures every gate cell when the counts equal the golden and the pinned counts', () => {
    const result = judge('zustand', goldenOf('zustand'), goldenOf('zustand'))
    expect('measured' in result && result.measured.length).toBe(6)
  })

  it('names a drain count that differs from the realtime count first', () => {
    const read = changedAt(goldenOf('zustand'), realtimeCell, 'drain')
    expect(judge('zustand', read)).toEqual({
      failure: {
        code: 'E-PACING',
        where: '400 users, scale 1: recomputes.topIds.actual',
        message: 'the count differs from the realtime count of the same cell',
        expected: '9180',
        actual: '9181',
      },
    })
  })

  it('compares a technology with a golden row with that row before its counts file', () => {
    const read = changedAt(
      changedAt(goldenOf('zustand'), realtimeCell, 'drain'),
      realtimeCell,
      'realtime',
    )
    expect(judge('zustand', read, read)).toMatchObject({
      failure: { code: 'E-GOLDEN', where: '400 users, scale 1: recomputes.topIds.actual' },
    })
  })

  it('compares the reference with every row whose recomputes equal the reference', () => {
    expect('measured' in judge('reference', goldenOf('reatom'))).toBe(true)
    expect(judge('reference', goldenOf('zustand'))).toMatchObject({
      failure: { code: 'E-GOLDEN', message: expect.stringContaining('golden reatom row') },
    })
  })

  it('compares a technology without a golden row with its counts file only', () => {
    expect('measured' in judge('library', goldenOf('zustand'))).toBe(true)
    const pinnedElsewhere = changedAt(goldenOf('zustand'), { users: 100, scale: 1 }, 'drain')
    expect(judge('library', goldenOf('zustand'), pinnedElsewhere)).toEqual({
      failure: {
        code: 'E-COUNTS',
        where: '100 users, scale 1: recomputes.topIds.actual',
        message: 'the count differs from counts.json',
        expected: '9123',
        actual: '9122',
      },
    })
  })

  it('holds a technology without a recompute exception to the reference recomputes before pinning', () => {
    expect('measured' in judge('library', goldenOf('reatom'), null, true)).toBe(true)
    expect(judge('library', goldenOf('zustand'), null, true)).toMatchObject({
      failure: {
        code: 'E-RECOMPUTES',
        where: '100 users, scale 1: recomputes.visibleIds.actual',
        message: expect.stringContaining('unless meta.ts declares no-input-memo or fixed-inputs'),
      },
    })
  })

  it('rejects recomputes below the reference even with a recompute exception', () => {
    const below = changedEverywhere(goldenOf('zustand'), (counts) => ({
      ...counts,
      recomputes: {
        ...counts.recomputes,
        totalScore: { ...counts.recomputes.totalScore, actual: 1 },
      },
    }))
    expect(judge('library', below)).toMatchObject({
      failure: {
        code: 'E-RECOMPUTES',
        where: '100 users, scale 1: recomputes.totalScore.actual',
        actual: '1',
        expected: expect.stringMatching(/^at least \d+$/),
      },
    })
  })

  it('counts a library-timer technology at realtime only and skips the drain comparison', () => {
    const drainDiffers: RecordedCounts = (cell, run) => {
      const counts = goldenOf('zustand')(cell, 'realtime')
      if (counts === null || run !== 'drain') return counts
      return withTopIds(counts, counts.recomputes.topIds.actual + 1)
    }
    expect(judge('zustand', drainDiffers)).toMatchObject({ failure: { code: 'E-PACING' } })
    const result = judge('zustand', drainDiffers, null, false, true)
    expect('measured' in result && result.measured.length).toBe(6)
  })

  it('fails a library-timer technology whose two realtime counts of a cell differ', () => {
    const scaleTwo = { users: 400, scale: 2 }
    const realtime: RecordedCounts = (cell, run) =>
      run === 'drain' ? null : goldenOf('zustand')(cell, 'realtime')
    expect(
      judge('zustand', changedAt(realtime, scaleTwo, 'realtime-repeat'), null, false, true),
    ).toEqual({
      failure: {
        code: 'E-TIMER-DRIFT',
        where: '400 users, scale 2: recomputes.topIds.actual',
        message: 'the count differs from the first realtime count of the same cell',
        expected: '9180',
        actual: '9181',
      },
    })
  })

  it('measures no cell of a library-timer technology without its second realtime count', () => {
    const firstOnly: RecordedCounts = (cell, run) =>
      run === 'realtime' ? goldenOf('zustand')(cell, run) : null
    expect(judge('zustand', firstOnly, null, false, true)).toEqual({ measured: [] })
  })

  describe('for a golden row without a counted run in some cells', () => {
    const uncounted = [2, 3, 4].map((scale) => ({ users: 400, scale }))
    const reduxElseReference: RecordedCounts = (cell, run) =>
      goldenOf('redux')(cell, run) ?? goldenOf('reatom')(cell, run)

    it('measures every gate cell, the uncounted ones from the own counts', () => {
      const result = judge('redux', reduxElseReference)
      expect(
        'measured' in result && result.measured.map(({ users, scale }) => ({ users, scale })),
      ).toEqual(gateCells(golden))
    })

    it('still compares the counted cells with the golden row', () => {
      expect(
        judge('redux', changedAt(reduxElseReference, { users: 100, scale: 1 }, 'drain')),
      ).toMatchObject({
        failure: { code: 'E-GOLDEN', where: '100 users, scale 1: recomputes.topIds.actual' },
      })
    })

    it('holds the uncounted cells to the reference recomputes as a floor and to its side effects', () => {
      const [scaleTwo] = uncounted
      if (scaleTwo === undefined) throw new Error('no uncounted cell')
      expect(judge('redux', changedAt(reduxElseReference, scaleTwo, 'drain'))).toMatchObject({
        measured: expect.any(Array),
      })
      const below: RecordedCounts = (cell, run) => {
        const counts = reduxElseReference(cell, run)
        if (counts === null || !isSameCell(cell, scaleTwo)) return counts
        return withTopIds(counts, counts.recomputes.topIds.reference - 1)
      }
      expect(judge('redux', below)).toMatchObject({
        failure: { code: 'E-RECOMPUTES', where: '400 users, scale 2: recomputes.topIds.actual' },
      })
      const twice: RecordedCounts = (cell, run) => {
        const counts = reduxElseReference(cell, run)
        if (counts === null || !isSameCell(cell, scaleTwo)) return counts
        return { ...counts, sideEffects: { ...counts.sideEffects, actual: 0 } }
      }
      expect(judge('redux', twice)).toMatchObject({
        failure: { code: 'E-SIDE-EFFECTS', where: '400 users, scale 2: sideEffects.actual' },
      })
    })

    it('names a gate cell that counts.json does not pin yet', () => {
      const pinnedWhereCounted: RecordedCounts = (cell, run) =>
        uncounted.some((each) => isSameCell(each, cell)) ? null : reduxElseReference(cell, run)
      expect(judge('redux', reduxElseReference, pinnedWhereCounted)).toEqual({
        failure: {
          code: 'E-COUNTS',
          where: '400 users, scale 2',
          message: 'counts.json pins no count for this gate cell',
          expected:
            'a pinned count for every gate cell; pin the missing cells with --rewrite-counts',
          actual: 'no pinned count',
        },
      })
    })
  })

  it('rejects side effects that differ from the reference before pinning', () => {
    const twice = changedEverywhere(goldenOf('reatom'), (counts) => ({
      ...counts,
      sideEffects: { ...counts.sideEffects, actual: counts.sideEffects.actual * 2 },
    }))
    expect(judge('library', twice, null, true)).toMatchObject({
      failure: { code: 'E-SIDE-EFFECTS', where: '100 users, scale 1: sideEffects.actual' },
    })
  })
})

type SpecOutcome = { title: string; ok: boolean; message?: string }

function reportOf(files: Readonly<Record<string, readonly SpecOutcome[]>>): JsonReport {
  return {
    suites: Object.entries(files).map(([file, specs]) => ({
      title: file,
      file,
      specs: specs.map(({ title, ok, message }) => ({
        title,
        ok,
        tests: [
          { results: [{ status: ok ? 'passed' : 'failed', errors: ok ? [] : [{ message }] }] },
        ],
      })),
    })),
  }
}

describe('routing Playwright failures', () => {
  const cells = gateCells(golden)
  const passing = {
    'technology-smoke.e2e.ts': [{ title: 'library runs in manual mode', ok: true }],
    'count-gate.e2e.ts': [{ title: 'library at 400 users', ok: true }],
  }
  const clean = { report: reportOf(passing), status: 0, output: '', cells, measured: cells }

  it('passes a clean run with every cell measured', () => {
    expect(smokeFailureOf(clean.report)).toBeNull()
    expect(browserFailureOf(clean)).toBeNull()
  })

  it('routes a failed smoke spec to E-SMOKE with the first error line and the other failures', () => {
    const report = reportOf({
      ...passing,
      'technology-smoke.e2e.ts': [
        {
          title: 'library runs in manual mode',
          ok: false,
          message: '\nError: console error\nat x',
        },
        { title: 'library runs in lab mode', ok: false, message: 'Error: timeout' },
      ],
    })
    expect(smokeFailureOf(report)).toEqual({
      code: 'E-SMOKE',
      where: 'technology-smoke.e2e.ts › library runs in manual mode',
      message: 'Error: console error',
      details: ['technology-smoke.e2e.ts › library runs in lab mode'],
    })
  })

  it('routes a failed count spec to E-BROWSER, not E-SMOKE', () => {
    const report = reportOf({
      ...passing,
      'count-gate.e2e.ts': [{ title: 'library at 400 users', ok: false, message: 'Timeout' }],
    })
    expect(smokeFailureOf(report)).toBeNull()
    expect(browserFailureOf({ ...clean, report })).toMatchObject({
      code: 'E-BROWSER',
      where: 'count-gate.e2e.ts › library at 400 users',
      message: 'Timeout',
    })
  })

  it('routes a missing cell and a failed Playwright run without failed specs to E-BROWSER', () => {
    expect(browserFailureOf({ ...clean, measured: cells.slice(1) })).toMatchObject({
      code: 'E-BROWSER',
      where: 'playwright',
      message: expect.stringMatching(/^no count was recorded for 100 users, scale 1/),
    })
    const noChrome = {
      ...clean,
      report: {
        errors: [{ message: 'browserType.launch: Chromium distribution not found\nmore' }],
      },
      status: 1,
      output: 'Error: browserType.launch failed',
    }
    expect(browserFailureOf(noChrome)).toEqual({
      code: 'E-BROWSER',
      where: 'playwright',
      message: 'playwright ended with status 1',
      details: [
        'browserType.launch: Chromium distribution not found',
        'Error: browserType.launch failed',
      ],
    })
  })
})
