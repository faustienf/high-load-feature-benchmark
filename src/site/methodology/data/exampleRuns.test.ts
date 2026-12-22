import { describe, expect, it } from 'vitest'
import { pickDetailsRun } from '../../../analysis/detailsRun.ts'
import type { ExampleRuns } from './exampleRuns.ts'
import { detailsRunOf, evenRuns, medianOf, middleRunsOf, oddRuns } from './exampleRuns.ts'
import { legacyScenarioAt } from './testing/legacyScenarios.ts'

const sampleRun = legacyScenarioAt(1).results['1']?.reatom?.runs.find((run) => run.details !== null)

function pickedTimeOf(times: ExampleRuns) {
  if (sampleRun === undefined) throw new Error('the legacy pass has no run with details')
  const runs = times.toReversed().map((boardEventTimeMs) => ({ ...sampleRun, boardEventTimeMs }))
  return pickDetailsRun({ runs, failedRuns: 0 })?.boardEventTimeMs
}

describe('the example runs of Repeats and noise', () => {
  it('show the median as the analysis computes it', () => {
    expect(middleRunsOf(oddRuns)).toEqual([44])
    expect(medianOf(oddRuns)).toBe(44)
    expect(middleRunsOf(evenRuns)).toEqual([44, 46])
    expect(medianOf(evenRuns)).toBe(45)
  })

  it('mark the run the analysis picks for the details', () => {
    expect(detailsRunOf(oddRuns)).toBe(pickedTimeOf(oddRuns))
    expect(detailsRunOf(evenRuns)).toBe(pickedTimeOf(evenRuns))
    expect(detailsRunOf(evenRuns)).toBe(46)
  })
})
