import { describe, expect, it } from 'vitest'
import type { RunSample } from '../results/passTypes.ts'
import { detailsAtScale } from './detailsAtScale.ts'
import { cellAt } from './scales.ts'
import {
  catchUpSecondsOf,
  detailsRunPosition,
  eventWeightedMeanMs,
  peakOf,
  scheduleSecondsOf,
  scoreRateAtSecond,
  secondCountOf,
} from './secondBySecond.ts'
import { passScenarioLike, technologies } from './testing/goldenCases.ts'

const { scenario, resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })

function sample(fields: Partial<RunSample>): RunSample {
  return { events: 0, eventTimeMs: null, loadPercent: 0, backlog: 0, uiLatencyMs: null, ...fields }
}

function samplesAt(scale: number, technology: string) {
  const found = detailsAtScale(resultsByScale, scale, technologies).find(
    (entry) => entry.technology === technology,
  )
  if (found === undefined) throw new Error(`no details for ${technology} at scale ${scale}`)
  return found.details.samples
}

describe('second by second', () => {
  it('ramps the score events from the first to the last rate of the schedule', () => {
    expect(scheduleSecondsOf(scenario)).toBe(30)
    expect(scoreRateAtSecond(scenario, 12)).toBe(230)
    expect(scoreRateAtSecond(scenario, 30)).toBe(500)
  })

  it('stretches the timeline to the longest run that kept catching up', () => {
    const schedule = scheduleSecondsOf(scenario)
    const redux = samplesAt(2, 'redux')
    const reatom = samplesAt(2, 'reatom')
    expect(secondCountOf([reatom], schedule)).toBe(30)
    expect(secondCountOf([reatom, redux], schedule)).toBe(35)
    expect(secondCountOf([], schedule)).toBe(30)
    expect(catchUpSecondsOf(redux, schedule)).toBe(5)
    expect(catchUpSecondsOf(reatom, schedule)).toBe(0)
  })

  it('weights the time per event by the events of each second', () => {
    const samples = [
      sample({ events: 10, eventTimeMs: 1 }),
      sample({ events: 30, eventTimeMs: 3 }),
      sample({ events: 0, eventTimeMs: null }),
    ]
    expect(eventWeightedMeanMs(samples)).toBe(2.5)
    expect(eventWeightedMeanMs([sample({ events: 5 })])).toBeNull()
  })

  it('finds the worst second and skips seconds without a reading', () => {
    const samples = [sample({ uiLatencyMs: 40 }), sample({ uiLatencyMs: null }), sample({})]
    expect(peakOf(samples, (entry) => entry.uiLatencyMs)).toBe(40)
    expect(peakOf([sample({})], (entry) => entry.uiLatencyMs)).toBeNull()
    expect(peakOf(samplesAt(4, 'redux'), (entry) => entry.backlog)).toBeGreaterThan(1000)
  })

  it('names the run the per-second lines come from', () => {
    const cell = cellAt(resultsByScale, 1, 'reatom')
    if (cell === null) throw new Error('no reatom cell')
    const position = detailsRunPosition(cell)
    expect(position?.count).toBe(3)
    expect(cell.runs[(position?.number ?? 0) - 1]?.details).not.toBeNull()
    expect(detailsRunPosition({ runs: [], failedRuns: 2 })).toBeNull()
  })
})
