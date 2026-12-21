import { describe, expect, it } from 'vitest'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { detailsByScale, everyColumnOf, summaryAt } from '../blocks/scaleDetails.ts'
import { longestWaitColumn, waitStatusOf, waitStatusText } from './longestWait.ts'

const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
const measured = detailsByScale(resultsByScale, [1, 2, 3, 4], technologies)
const column = longestWaitColumn(everyColumnOf(measured))

function summaryOf(technology: string, scale: number) {
  const summary = summaryAt(measured, scale, technology)
  if (summary === null) throw new Error(`no ${technology} run at scale ${scale}`)
  return summary
}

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
})
