import { describe, expect, it } from 'vitest'
import countsGolden from '../../test/golden/counts.json' with { type: 'json' }
import { componentKinds, derivedNames } from '../core/types.ts'
import {
  gateCells,
  goldenRunsAt,
  readGoldenCounts,
  referenceTechnology,
} from '../harness/goldenCounts.ts'
import {
  describeCell,
  firstCountsDivergence,
  readPinnedCounts,
  serializePinnedCounts,
} from '../harness/pinnedCounts.ts'
import { recomputeExceptionOf, timerMovedValuesOf } from '../kit/contractNames.ts'
import { technologyCatalog } from './catalog.ts'

const golden = readGoldenCounts(countsGolden)

const countsTexts = import.meta.glob<string>('./*/counts.json', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const pinnedTechnologies = technologyCatalog.flatMap(({ meta }) => {
  const text = countsTexts[`./${meta.id}/counts.json`]
  return text === undefined
    ? []
    : [{ meta, text, pinned: readPinnedCounts(JSON.parse(text), meta.id) }]
})

describe('pinned counts files', () => {
  it('belong to catalog technologies only', () => {
    const folders = Object.keys(countsTexts).map((path) => path.split('/')[1])
    expect(folders.toSorted()).toEqual(pinnedTechnologies.map(({ meta }) => meta.id).toSorted())
  })

  it.each(pinnedTechnologies.map((entry) => [entry.meta.id, entry] as const))(
    '%s is written in the canonical form on the gate cells of the golden scenario',
    (_, { text, pinned }) => {
      expect(serializePinnedCounts(pinned)).toBe(text)
      expect(pinned.scenario).toEqual(golden.scenario)
      expect(pinned.cells.map(({ users, scale }) => ({ users, scale }))).toEqual(gateCells(golden))
    },
  )

  it.each(pinnedTechnologies.map((entry) => [entry.meta.id, entry] as const))(
    '%s equals its golden rows in every cell they counted',
    (_, { meta, pinned }) => {
      for (const cell of pinned.cells) {
        for (const run of goldenRunsAt(meta.id, cell, golden)) {
          expect(
            firstCountsDivergence(run.counts, cell.counts, timerMovedValuesOf(meta)),
            `${run.row} at ${describeCell(cell)}`,
          ).toBeNull()
        }
      }
    },
  )

  it.each(pinnedTechnologies.map((entry) => [entry.meta.id, entry] as const))(
    '%s renders, mounts and runs side effects as the reference in every cell, wasting no render',
    (_, { pinned }) => {
      for (const cell of pinned.cells) {
        const where = describeCell(cell)
        const [reference] = goldenRunsAt(referenceTechnology, cell, golden)
        expect(reference, `a golden reference run at ${where}`).toBeDefined()
        for (const kind of componentKinds) {
          expect(cell.counts.renders[kind], `${kind} at ${where}`).toEqual({
            ...reference?.counts.renders[kind],
            wastedRenders: 0,
          })
        }
        expect(cell.counts.totals.wastedRenders, where).toBe(0)
        expect(cell.counts.sideEffects, where).toEqual(reference?.counts.sideEffects)
      }
    },
  )

  it.each(pinnedTechnologies.map((entry) => [entry.meta.id, entry] as const))(
    '%s recomputes exactly the reference unless a recompute exception or a library timer moves the value, never less',
    (_, { meta, pinned }) => {
      const hasRecomputeException = recomputeExceptionOf(meta.exceptions) !== null
      const timerMovedValues = timerMovedValuesOf(meta)
      for (const cell of pinned.cells) {
        for (const name of derivedNames) {
          const { actual, reference } = cell.counts.recomputes[name]
          const where = `${name} at ${describeCell(cell)}`
          const mayExceedReference = hasRecomputeException || timerMovedValues.includes(name)
          if (mayExceedReference) expect(actual, where).toBeGreaterThanOrEqual(reference)
          else expect(actual, where).toBe(reference)
        }
      }
    },
  )
})
