import { describe, expect, it } from 'vitest'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import type { ActualVsReference, RunSummary } from '../../../results/passTypes.ts'
import { changeRatioFormatOf } from '../../data/recomputeSummaries.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import { fixedRatioText, ratioFormatter } from '../../format/numberText.ts'
import { detailsByScale, detailsColumnsAt, everySummaryOf } from '../blocks/scaleDetails.ts'
import type { RecomputeRow } from './recomputesText.ts'
import { changeSummaryOf, extraPerEventText, libraryRecomputeRows } from './recomputesText.ts'

const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })

const [baseColumn] = detailsColumnsAt(resultsByScale, 1, ['reatom'])

function counts(actual: number, reference: number): ActualVsReference {
  return { actual, reference }
}

function rowOf(countsByScale: readonly ActualVsReference[]): RecomputeRow {
  if (baseColumn === undefined) throw new Error('no reatom run at scale 1')
  const runs = countsByScale.map((_, index) => ({
    scale: index + 1,
    summary: { ...baseColumn.summary },
  }))
  const bySummary = new Map<RunSummary, ActualVsReference>(
    runs.map(({ summary }, index) => [summary, countsByScale[index] ?? counts(0, 0)]),
  )
  return {
    key: 'row',
    label: 'Row',
    technology: 'reatom',
    runs,
    counts: (summary) => {
      const found = bySummary.get(summary)
      if (found === undefined) throw new Error('no counts for this run')
      return found
    },
    extra: null,
  }
}

function changeOf(countsByScale: readonly ActualVsReference[], ratioText: RatioFormat) {
  return changeSummaryOf(rowOf(countsByScale), ratioText)
}

function markOf(actual: number, reference: number, ratioText: RatioFormat = fixedRatioText) {
  return changeOf([counts(actual, reference)], ratioText).mark
}

describe('changeSummaryOf', () => {
  it('reads recomputes equal to the reference count as a quiet equal sign', () => {
    expect(markOf(34005, 34005)).toMatchObject({
      text: '=',
      spoken: 'equal to the reference',
      tone: 'quiet',
    })
    expect(changeOf([counts(34005, 34005)], fixedRatioText).isEqual).toBe(true)
  })

  it('prints more recomputes as a ratio with two decimals, trailing zeros kept', () => {
    expect(markOf(38175, 34005)).toMatchObject({ text: '×1.12', tone: 'more' })
    expect(markOf(150, 100)).toMatchObject({ text: '×1.50', tone: 'more' })
    expect(markOf(95788, 34005)).toMatchObject({ text: '×2.82', tone: 'more' })
  })

  it('prints fewer recomputes as a ratio in the fewer tone', () => {
    expect(markOf(90, 100)).toMatchObject({ text: '×0.90', tone: 'fewer' })
  })

  it('prints a row whose every change is under 1% of its reference count in recomputes', () => {
    expect(markOf(1003, 1000)).toMatchObject({
      text: '+3 recomputes',
      spoken: '3 recomputes more than the reference',
      tone: 'more',
    })
    expect(markOf(999, 1000)).toMatchObject({
      text: '−1 recompute',
      spoken: '1 recompute fewer than the reference',
      tone: 'fewer',
    })
  })

  it('prints a change whose ratio would read as ×1.00 in recomputes beside the ratios of its row', () => {
    const change = changeOf(
      [counts(1130, 1000), counts(1060, 1000), counts(1003, 1000), counts(1002, 1000)],
      ratioFormatter([1.13, 1.06]),
    )
    expect(change.changes.map(({ mark }) => mark?.text ?? null)).toEqual([
      '×1.13',
      '×1.06',
      '+3 recomputes',
      '+2 recomputes',
    ])
    expect(change.mark).toBeNull()
  })

  it('prints a ratio in the format of its column', () => {
    expect(markOf(1200, 100, ratioFormatter([12, 1.5]))?.text).toBe('×12.00')
    expect(markOf(1200, 100, fixedRatioText)?.text).toBe('×12')
  })

  it('says so when there is no reference to compare with', () => {
    expect(markOf(5, 0)?.text).toBe('no reference')
  })
})

describe('extraPerEventText', () => {
  it('keeps two decimals in every column', () => {
    expect(extraPerEventText(0.4616)).toBe('+0.46')
    expect(extraPerEventText(6.8146)).toBe('+6.81')
    expect(extraPerEventText(-0.05)).toBe('-0.05')
  })

  it('adds decimals only when two would print the extra recomputes as zero', () => {
    expect(extraPerEventText(0.0034)).toBe('+0.003')
    expect(extraPerEventText(-0.0034)).toBe('-0.003')
  })

  it('prints no sign for no extra recomputes and an en dash without board events', () => {
    expect(extraPerEventText(0)).toBe('0')
    expect(extraPerEventText(null)).toBe('–')
  })
})

describe('the total against the reference', () => {
  it('prints the change of every library at scale 1, bold above the reference and quiet when equal', () => {
    const measured = detailsByScale(resultsByScale, [1], technologies)
    const ratioText = changeRatioFormatOf(everySummaryOf(measured))
    const totals = libraryRecomputeRows(measured, [1], technologies).map((row) => {
      const { mark } = changeSummaryOf(row, ratioText)
      return [row.technology, mark?.text ?? null, mark?.tone ?? null]
    })
    expect(totals).toEqual([
      ['reatom', '=', 'quiet'],
      ['redux', '×1.12', 'more'],
      ['jotai', '=', 'quiet'],
      ['nanostores', '×1.12', 'more'],
      ['zustand', '×2.82', 'more'],
      ['xstate', '×2.13', 'more'],
      ['tanstack-query', '×1.97', 'more'],
    ])
  })
})
