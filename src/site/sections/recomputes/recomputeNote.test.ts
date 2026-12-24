import { describe, expect, it } from 'vitest'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { legacyPassId } from '../../data/legacyPass.ts'
import { wordJoiner } from '../blocks/blockText.ts'
import { detailsByScale, runsOf } from '../blocks/scaleDetails.ts'
import { recomputeNoteOf } from './recomputeNote.ts'

const scales = [1, 2, 3, 4]

describe('recomputeNoteOf', () => {
  it('keeps the share range of the guards on one line', () => {
    const scenario = { userCount: 400, cpuSlowdown: 4 }
    const { resultsByScale } = passScenarioLike(scenario)
    const columns = detailsByScale(resultsByScale, scales, technologies)
    const note = recomputeNoteOf('redux', runsOf(columns, scales, 'redux'), {
      passId: legacyPassId,
      scenario,
    })
    expect(note?.guardText).toBe(
      `Top users, leaderboard closed: 97–${wordJoiner}98% of the extra recomputes are O(1) guards at scales 1 and 2.`,
    )
  })
})
