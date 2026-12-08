import { describe, expect, it } from 'vitest'
import { expectCommits } from '../core/expectedCommits.ts'
import { recordFromKeys } from '../core/recordFromKeys.ts'
import { readScenario } from '../core/scenario.ts'
import { createSchedule } from '../core/schedule.ts'
import { componentKinds, derivedNames } from '../core/types.ts'
import type { DerivedName } from '../core/types.ts'
import { countsOfRun, pinnedScenarioOf } from '../harness/pinnedCounts.ts'
import type { PinnedCounts } from '../harness/pinnedCounts.ts'
import { buildCountReport, chooseRecomputeCheck, exceptionNote } from './countReport.ts'
import type { CountedSummary, RecomputeCheck } from './countReport.ts'

const schedule = createSchedule(
  readScenario(new URLSearchParams({ users: '60', seconds: '4', rate: '100' })),
)
const delivered = schedule.events.length
const expected = expectCommits(schedule, 1)

function summaryWith(recomputeActual: (reference: number) => number): CountedSummary {
  const renders = recordFromKeys(componentKinds, (kind) => ({
    ...expected[kind],
    wastedRenders: 0,
  }))
  const recomputes = recordFromKeys(derivedNames, (_, index) => {
    const reference = 100 + index
    return { actual: recomputeActual(reference), reference }
  })
  const sumOf = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0)
  const totals = {
    events: delivered,
    renders: sumOf(componentKinds.map((kind) => renders[kind].renders)),
    mounts: sumOf(componentKinds.map((kind) => renders[kind].mounts)),
    recomputes: sumOf(derivedNames.map((name) => recomputes[name].actual)),
    wastedRenders: 0,
    sideEffects: 0,
  }
  return {
    delivery: { delivered, scheduled: delivered, deliveredBoardEvents: delivered },
    renders,
    recomputes,
    sideEffects: { actual: 0, reference: 0 },
    totals,
    unattributedCommits: 0,
  }
}

const reference: RecomputeCheck = { kind: 'reference' }
const notPinned: RecomputeCheck = { kind: 'not-pinned', reason: 'not-a-pinned-cell' }

function pinnedAt(recomputeActual: (reference: number) => number): RecomputeCheck {
  const counts = countsOfRun(summaryWith(recomputeActual))
  return { kind: 'pinned', cell: { users: 60, scale: 1, counts } }
}

function statusOf(summary: CountedSummary, check: RecomputeCheck) {
  return buildCountReport(summary, schedule, 1, check).status
}

const pinnedScenario = readScenario(new URLSearchParams({ users: '400' }))

function pinnedCountsAt(users: number): PinnedCounts {
  const counts = countsOfRun(summaryWith((value) => value))
  return {
    schemaVersion: 1,
    technology: 'library',
    scenario: pinnedScenarioOf(pinnedScenario),
    cells: [{ users, scale: 1, counts }],
  }
}

const fullDelivery = { delivered: 10, scheduled: 10, deliveredBoardEvents: 8 }

describe('count report checks', () => {
  it('passes recomputes equal to the reference and fails any other count', () => {
    expect(
      statusOf(
        summaryWith((value) => value),
        reference,
      ),
    ).toBe('pass')
    expect(
      statusOf(
        summaryWith((value) => value * 3),
        reference,
      ),
    ).toBe('fail')
    expect(
      statusOf(
        summaryWith((value) => value - 1),
        reference,
      ),
    ).toBe('fail')
  })

  it('compares recomputes exactly with the pinned counts of the cell', () => {
    const triple = (value: number) => value * 3
    expect(statusOf(summaryWith(triple), pinnedAt(triple))).toBe('pass')
    expect(
      statusOf(
        summaryWith((value) => value * 3 + 1),
        pinnedAt(triple),
      ),
    ).toBe('fail')
    expect(
      statusOf(
        summaryWith((value) => value),
        pinnedAt(triple),
      ),
    ).toBe('fail')
    const rows = buildCountReport(summaryWith(triple), schedule, 1, pinnedAt(triple)).recomputes
    expect(rows.map(({ name }) => name)).toEqual<DerivedName[]>([...derivedNames])
    expect(rows.every(({ actual, expected }) => actual === expected)).toBe(true)
  })

  it('labels unpinned recomputes instead of passing them, and still checks commits', () => {
    const summary = summaryWith((value) => value * 3)
    expect(statusOf(summary, notPinned)).toBe('not-pinned')
    const rows = buildCountReport(summary, schedule, 1, notPinned).recomputes
    expect(rows.every(({ expected }) => expected === null)).toBe(true)
    const kind = componentKinds[0]
    const counts = summary.renders[kind]
    const withExtraRender = {
      ...summary,
      renders: { ...summary.renders, [kind]: { ...counts, renders: counts.renders + 1 } },
    }
    expect(statusOf(withExtraRender, notPinned)).toBe('fail')
  })
})

describe('choosing the recompute check', () => {
  const base = {
    isHeldToReference: false,
    isCountedAtRealtimeOnly: false,
    pinned: pinnedCountsAt(400),
    scenario: pinnedScenario,
    pacing: 'drain' as const,
    buildMode: 'production' as const,
    delivery: fullDelivery,
  }

  it('uses the pinned cell for a production run of a pinned cell with every event delivered', () => {
    expect(chooseRecomputeCheck(base)).toMatchObject({ kind: 'pinned', cell: { users: 400 } })
    expect(chooseRecomputeCheck({ ...base, isHeldToReference: true }).kind).toBe('pinned')
  })

  it('does not pin a development build, a partial delivery or another scenario', () => {
    const notPinnedCell = { kind: 'not-pinned', reason: 'not-a-pinned-cell' }
    expect(chooseRecomputeCheck({ ...base, buildMode: 'development' })).toEqual(notPinnedCell)
    expect(chooseRecomputeCheck({ ...base, delivery: { ...fullDelivery, delivered: 9 } })).toEqual(
      notPinnedCell,
    )
    const otherScenario = readScenario(new URLSearchParams({ users: '400', seconds: '8' }))
    expect(chooseRecomputeCheck({ ...base, scenario: otherScenario })).toEqual(notPinnedCell)
    expect(chooseRecomputeCheck({ ...base, pinned: pinnedCountsAt(100) })).toEqual(notPinnedCell)
  })

  it('checks a library-timer technology against its pins at realtime pacing only', () => {
    const timer = { ...base, isCountedAtRealtimeOnly: true }
    expect(chooseRecomputeCheck({ ...timer, pacing: 'realtime' }).kind).toBe('pinned')
    expect(chooseRecomputeCheck(timer)).toEqual({
      kind: 'not-pinned',
      reason: 'pinned-at-realtime',
    })
    expect(chooseRecomputeCheck({ ...timer, isHeldToReference: true })).toEqual({
      kind: 'reference',
    })
  })

  it('falls back to the reference without a recompute exception and to not pinned without counts', () => {
    expect(chooseRecomputeCheck({ ...base, pinned: null, isHeldToReference: true })).toEqual({
      kind: 'reference',
    })
    expect(chooseRecomputeCheck({ ...base, pinned: null })).toEqual({
      kind: 'not-pinned',
      reason: 'no-counts-file',
    })
  })
})

describe('the exception note of the run page', () => {
  const pinnedCheck = chooseRecomputeCheck({
    isHeldToReference: false,
    isCountedAtRealtimeOnly: false,
    pinned: pinnedCountsAt(400),
    scenario: pinnedScenario,
    pacing: 'drain',
    buildMode: 'production',
    delivery: fullDelivery,
  })

  it('says nothing for a technology held to the reference', () => {
    expect(exceptionNote({ kind: 'reference' }, 'library', null)).toBeNull()
  })

  it('names each recompute exception and marks pins without a golden row as self-certified', () => {
    expect(exceptionNote(pinnedCheck, 'library', 'fixed-inputs')).toMatch(
      /memoizes its derived values on a fixed list of inputs \(fixed-inputs\).*test\/golden\/counts\.json has no row for library, so they are self-certified and need human review/,
    )
    expect(exceptionNote(pinnedCheck, 'zustand', 'no-input-memo')).toMatch(
      /pinned them from its own Chrome run, equal to the golden zustand row of test\/golden\/counts\.json\.$/,
    )
    expect(exceptionNote(pinnedCheck, 'library', 'no-input-memo')).toMatch(
      /without memoizing them on their inputs \(no-input-memo\)/,
    )
  })

  it('says where the counts come from when the run is not pinned', () => {
    const noCounts: RecomputeCheck = { kind: 'not-pinned', reason: 'no-counts-file' }
    expect(exceptionNote(noCounts, 'library', 'no-input-memo')).toMatch(
      /There is no src\/technologies\/library\/counts\.json yet/,
    )
    const drained: RecomputeCheck = { kind: 'not-pinned', reason: 'pinned-at-realtime' }
    expect(exceptionNote(drained, 'library', 'fixed-inputs')).toMatch(
      /\(library-timer\), so its counts are pinned at realtime pacing only, and this drain run is not checked/,
    )
  })
})
