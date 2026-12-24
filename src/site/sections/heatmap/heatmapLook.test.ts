import { expect, it } from 'vitest'
import { scaleScoreOf } from '../../../analysis/scaleScore.ts'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import { scoreboardFor } from '../../data/scenarioData.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { legacyScenarioAt } from '../../methodology/data/testing/legacyScenarios.ts'
import { factorPipsOf, scaleScoreSampleOf, scoreSampleOf } from './heatmapLook.ts'

const data = legacyScenarioAt(4)

const board = scoreboardFor(data, scoringRules.factors)

it('colors a dash by the Score of its factor alone at that scale', () => {
  for (const factor of shownFactors) {
    const alone = scoreboardFor(data, [factor])
    board.rows.forEach((row, rowIndex) => {
      row.cells.forEach((cell, scaleIndex) => {
        const pip = factorPipsOf(cell, scoringRules.factors).find((each) => each.factor === factor)
        const cellAlone = alone.rows[rowIndex]?.cells[scaleIndex] ?? null
        const scoreAlone = cellAlone === null ? null : scaleScoreOf(cellAlone)
        if (pip?.state !== 'scored') {
          expect(scoreAlone).toBeNull()
          return
        }
        expect(pip.severity).toBeCloseTo(scoreAlone?.value ?? Number.NaN, 12)
      })
    })
  }
})

it('takes both Scores of the key from the first row that has them', () => {
  const [first] = board.rows
  const cell = first?.cells[0] ?? null
  expect(first?.score).toBeTruthy()
  expect(scoreSampleOf(board.rows)).toEqual({
    ofScale: cell === null ? null : scaleScoreOf(cell),
    ofEveryScale: first?.score,
  })
})

it('takes the one Score of the narrow key from the scale on screen', () => {
  board.scales.forEach((_, scaleIndex) => {
    const cell = board.rows[0]?.cells[scaleIndex] ?? null
    expect(cell).not.toBeNull()
    expect(scaleScoreSampleOf(board.rows, scaleIndex)).toEqual({
      ofScale: cell === null ? null : scaleScoreOf(cell),
      ofEveryScale: null,
    })
  })
  expect(scaleScoreSampleOf([], 0)).toBeNull()
})

it('needs no key for the two Scores when the pass has one scale', () => {
  const rows = board.rows.map((row) => ({ ...row, cells: row.cells.slice(0, 1) }))
  expect(scoreSampleOf(rows)).toBeNull()
  expect(scoreSampleOf([])).toBeNull()
})
