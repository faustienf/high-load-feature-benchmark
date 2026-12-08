import { describe, expect, it } from 'vitest'
import countsGolden from '../../test/golden/counts.json' with { type: 'json' }
import { readScenario } from '../core/scenario.ts'
import { componentKinds, derivedNames } from '../core/types.ts'
import { goldenRunAt, readGoldenCounts } from './goldenCounts.ts'
import {
  buildPinnedCounts,
  firstCountsDivergence,
  pinnedCellFor,
  readPinnedCounts,
  serializePinnedCounts,
} from './pinnedCounts.ts'
import type { CellCounts } from './pinnedCounts.ts'

const golden = readGoldenCounts(countsGolden)

function goldenCounts(users: number, scale: number): CellCounts {
  const run = goldenRunAt('reatom', { users, scale }, golden)
  if (run === undefined) throw new Error(`no reatom golden run at ${users} users, scale ${scale}`)
  return run.counts
}

const counts400 = goldenCounts(400, 1)
const counts100 = goldenCounts(100, 1)

function pinnedOf(cells = [{ users: 400, scale: 1, counts: counts400 }]) {
  return buildPinnedCounts('library', golden.scenario, cells)
}

describe('pinned counts', () => {
  it('serializes cells sorted and keys in one order, so a rewrite is byte-identical', () => {
    const forward = pinnedOf([
      { users: 400, scale: 1, counts: counts400 },
      { users: 100, scale: 1, counts: counts100 },
    ])
    const reversed = pinnedOf([
      { users: 100, scale: 1, counts: counts100 },
      { users: 400, scale: 1, counts: counts400 },
    ])
    const text = serializePinnedCounts(forward)
    expect(serializePinnedCounts(reversed)).toBe(text)
    expect(forward.cells.map(({ users }) => users)).toEqual([100, 400])
    const reread = readPinnedCounts(JSON.parse(text), 'library')
    expect(serializePinnedCounts(reread)).toBe(text)
    expect(Object.keys(reread.cells[0]?.counts.renders ?? {})).toEqual([...componentKinds])
    expect(Object.keys(reread.cells[0]?.counts.recomputes ?? {})).toEqual([...derivedNames])
    expect(text.endsWith('}\n')).toBe(true)
  })

  it('names the most specific divergence first', () => {
    expect(firstCountsDivergence(counts400, counts400, [])).toBeNull()
    const changed: CellCounts = {
      ...counts400,
      totals: { ...counts400.totals, recomputes: counts400.totals.recomputes + 5 },
      recomputes: {
        ...counts400.recomputes,
        topIds: { actual: counts400.recomputes.topIds.actual + 5, reference: 4230 },
      },
    }
    expect(firstCountsDivergence(counts400, changed, [])).toEqual({
      path: 'recomputes.topIds.actual',
      expected: 4230,
      actual: 4235,
    })
    const card = { ...counts400.renders.card, renders: counts400.renders.card.renders + 1 }
    expect(
      firstCountsDivergence(counts400, { ...changed, renders: { ...counts400.renders, card } }, []),
    ).toMatchObject({ path: 'renders.card.renders' })
  })

  describe('with a value a library timer moves', () => {
    const moved = counts400.recomputes.selectedDetails

    function withSelectedDetails(change: Partial<typeof moved>, totalsDelta = 0): CellCounts {
      return {
        ...counts400,
        totals: { ...counts400.totals, recomputes: counts400.totals.recomputes + totalsDelta },
        recomputes: { ...counts400.recomputes, selectedDetails: { ...moved, ...change } },
      }
    }

    it('skips its actual recomputes and the recompute total', () => {
      const above = withSelectedDetails({ actual: moved.actual + 3 }, 3)
      expect(firstCountsDivergence(counts400, above, ['selectedDetails'])).toBeNull()
      expect(firstCountsDivergence(counts400, above, [])).toEqual({
        path: 'recomputes.selectedDetails.actual',
        expected: moved.actual,
        actual: moved.actual + 3,
      })
    })

    it('still compares its reference', () => {
      const otherReference = withSelectedDetails({ reference: moved.reference + 1 })
      expect(firstCountsDivergence(counts400, otherReference, ['selectedDetails'])).toEqual({
        path: 'recomputes.selectedDetails.reference',
        expected: moved.reference,
        actual: moved.reference + 1,
      })
    })

    it('still compares every other value, render and total exactly', () => {
      const topIds = {
        ...counts400.recomputes.topIds,
        actual: counts400.recomputes.topIds.actual + 1,
      }
      const otherValue = { ...counts400, recomputes: { ...counts400.recomputes, topIds } }
      expect(firstCountsDivergence(counts400, otherValue, ['selectedDetails'])).toMatchObject({
        path: 'recomputes.topIds.actual',
      })
      const mounts = { ...counts400.totals, mounts: counts400.totals.mounts + 1 }
      expect(
        firstCountsDivergence(counts400, { ...counts400, totals: mounts }, ['selectedDetails']),
      ).toMatchObject({ path: 'totals.mounts' })
    })

    it('compares the recompute total when no value is moved', () => {
      const total = { ...counts400.totals, recomputes: counts400.totals.recomputes + 1 }
      expect(firstCountsDivergence(counts400, { ...counts400, totals: total }, [])).toEqual({
        path: 'totals.recomputes',
        expected: counts400.totals.recomputes,
        actual: counts400.totals.recomputes + 1,
      })
    })
  })

  it('finds the pinned cell only for the pinned scenario', () => {
    const pinned = pinnedOf()
    expect(pinnedCellFor(pinned, readScenario(new URLSearchParams()))?.users).toBe(400)
    expect(
      pinnedCellFor(pinned, readScenario(new URLSearchParams({ users: '100' }))),
    ).toBeUndefined()
    expect(
      pinnedCellFor(pinned, readScenario(new URLSearchParams({ seconds: '8' }))),
    ).toBeUndefined()
    expect(pinnedCellFor(pinned, readScenario(new URLSearchParams({ cpu: '4' })))).toBeUndefined()
  })

  it('rejects counts of another technology, another schema or with a broken count', () => {
    const json = JSON.parse(serializePinnedCounts(pinnedOf())) as Record<string, unknown>
    expect(() => readPinnedCounts(json, 'other')).toThrow(/counts.technology must be "other"/)
    expect(() => readPinnedCounts({ ...json, schemaVersion: 2 }, 'library')).toThrow(
      /schemaVersion/,
    )
    expect(() => readPinnedCounts({ ...json, cells: [] }, 'library')).toThrow(/at least one cell/)
    const card = { ...counts400.renders.card, mounts: -1 }
    const broken = pinnedOf([
      { users: 400, scale: 1, counts: { ...counts400, renders: { ...counts400.renders, card } } },
    ])
    expect(() => readPinnedCounts(broken, 'library')).toThrow(/renders\.card\.mounts/)
  })
})
