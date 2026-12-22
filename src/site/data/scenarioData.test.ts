import { expect, test } from 'vitest'
import passJson from '../../../results/passes/legacy-poc/pass.json' with { type: 'json' }
import { scaleScoresOf } from '../../analysis/scaleScore.ts'
import { buildScoreboard } from '../../analysis/scoreboard.ts'
import type { Scoreboard } from '../../analysis/scoreboard.ts'
import { scoringRules } from '../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../analysis/scoringRules.ts'
import { loadPass } from '../../results/loadPass.ts'
import { inLibraryOrder } from './libraryOrder.ts'
import { publishPasses } from './publishPasses.ts'
import { analyzeScenario, scoreboardFor } from './scenarioData.ts'

function firstScenario() {
  const pass = loadPass(passJson)
  const [published] = publishPasses([pass]).index.passes
  const [entry] = published?.scenarios ?? []
  const [results] = pass.scenarios
  if (published === undefined || entry === undefined || results === undefined) {
    throw new Error('the legacy pass has no scenarios')
  }
  return { pass, data: analyzeScenario(published.header, entry, results) }
}

function scaleScores(board: Scoreboard) {
  return Object.fromEntries(
    board.rows.map((row) => [
      row.technology,
      scaleScoresOf(row).map((score) => score?.value.toFixed(2) ?? null),
    ]),
  )
}

test('analyzes a scenario over every technology of the pass, in the library order', () => {
  const { pass, data } = firstScenario()
  const technologies = inLibraryOrder(Object.keys(pass.libraries))
  expect(data.technologies).toEqual(technologies)
  expect(data.scales).toEqual([1, 2, 3, 4])
  expect(data.scoreboard.rows.map((row) => row.technology)).toEqual(technologies)
})

test('reuses the precomputed scoreboard for the default factors in any order', () => {
  const { data } = firstScenario()
  expect(scoreboardFor(data, scoringRules.defaultFactors)).toBe(data.scoreboard)
  expect(scoreboardFor(data, [...scoringRules.defaultFactors].reverse())).toBe(data.scoreboard)
})

test('scores only the chosen factors for any other selection', () => {
  const { data } = firstScenario()
  const board = scoreboardFor(data, ['mountTime'])
  expect(board).not.toBe(data.scoreboard)
  expect(scaleScores(data.scoreboard)).toMatchObject({
    zustand: ['1.59', '1.66', '1.34', '1.60'],
    xstate: ['1.31', '0.73', '0.23', '0.57'],
    'tanstack-query': ['3.20', '3.65', '3.67', '3.79'],
  })
  expect(scaleScores(board)).toMatchObject({
    zustand: ['0.00', '0.00', '0.00', '0.00'],
    xstate: ['0.00', '0.02', '0.14', '0.00'],
    'tanstack-query': ['3.20', '3.65', '3.67', '3.79'],
  })
})

test('builds every Score over all libraries of the pass, so the library filter cannot move one', () => {
  const { data } = firstScenario()
  const factors: readonly CurrentFactor[] = ['eventTime', 'load']
  const shown = ['reatom', 'redux', 'jotai']
  const board = scoreboardFor(data, factors)
  expect(board).toEqual(
    buildScoreboard(data.results, data.scenario, factors, data.technologies, scoringRules),
  )
  const shownOnly = buildScoreboard(data.results, data.scenario, factors, shown, scoringRules)
  expect(scaleScores(shownOnly).reatom).not.toEqual(scaleScores(board).reatom)
})
