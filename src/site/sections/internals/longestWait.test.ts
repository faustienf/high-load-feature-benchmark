import { describe, expect, it } from 'vitest'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { detailsByScale, everyColumnOf, summaryAt } from '../blocks/scaleDetails.ts'
import {
  decadeLinesMs,
  hasLongestWaitOfDeliveredRun,
  hasStalledRun,
  longestWaitColumn,
  noticeableDelayMs,
  waitAxis,
  waitPosition,
  waitRowsOf,
  waitRulerLabels,
  waitStatusOf,
  waitStatusText,
} from './longestWait.ts'

const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
const measured = detailsByScale(resultsByScale, [1, 2, 3, 4], technologies)
const column = longestWaitColumn(everyColumnOf(measured))

function summaryOf(technology: string, scale: number) {
  const summary = summaryAt(measured, scale, technology)
  if (summary === null) throw new Error(`no ${technology} run at scale ${scale}`)
  return summary
}

describe('wait ruler', () => {
  it('labels the start of the axis and every line the strips draw', () => {
    expect(waitRulerLabels.map(({ text }) => text)).toEqual(['1 ms', '10', '100', '1 s', '10 s'])
    expect(waitRulerLabels.map(({ ms }) => ms)).toEqual(
      [waitAxis.lowestMs, ...decadeLinesMs, noticeableDelayMs].toSorted(
        (first, second) => first - second,
      ),
    )
  })

  it('spaces the lines evenly, each ten times the one before', () => {
    expect(waitRulerLabels.map(({ ms }) => waitPosition(ms).toFixed(4))).toEqual([
      '0.0000',
      '0.2000',
      '0.4000',
      '0.6000',
      '0.8000',
    ])
  })
})

describe('longest wait', () => {
  it('prints every wait through one column of the pass', () => {
    expect(
      technologies.map((technology) => column.value(summaryOf(technology, 1).maxLagMs)),
    ).toEqual(['11 ms', '127 ms', '9 ms', '12 ms', '20 ms', '19 ms', '24 ms'])
    expect(column.value(summaryOf('redux', 4).maxLagMs)).toBe('23,102 ms')
  })

  it('reads a run that lost events as fell behind and one that waited 100 ms as stalled', () => {
    const redux = summaryOf('redux', 4)
    expect([redux.delivery.delivered, redux.delivery.scheduled]).toEqual([6010, 19260])
    expect(waitStatusText[waitStatusOf(redux)]).toBe('fell behind')
    expect(waitStatusText[waitStatusOf(summaryOf('redux', 1))]).toBe('stalled')
    expect(waitStatusText[waitStatusOf(summaryOf('reatom', 4))]).toBe('under 100 ms')
  })

  it('keys a stalled run and a filled card square only where the shown rows have one', () => {
    const rowsOf = (technology: string) => waitRowsOf(measured, [1, 2, 3, 4], [technology])
    expect(hasStalledRun(rowsOf('redux'))).toBe(true)
    expect(hasStalledRun(rowsOf('reatom'))).toBe(false)
    expect(hasLongestWaitOfDeliveredRun(rowsOf('reatom'))).toBe(true)
    expect(hasLongestWaitOfDeliveredRun(rowsOf('redux'))).toBe(false)
  })
})
