import passJson from '../../../../../results/passes/legacy-poc/pass.json' with { type: 'json' }
import { loadPass } from '../../../../results/loadPass.ts'
import { publishPasses, scenarioKeyOf } from '../../../data/publishPasses.ts'
import { mainScenarioAt } from '../../../data/scenarioChoice.ts'
import type { ScenarioData } from '../../../data/scenarioData.ts'
import { analyzeScenario } from '../../../data/scenarioData.ts'

const pass = loadPass(passJson)

const [published] = publishPasses([pass]).index.passes

export function legacyScenarioAt(cpuSlowdown: number): ScenarioData {
  const entry = published === undefined ? null : mainScenarioAt(published.scenarios, cpuSlowdown)
  const results = pass.scenarios.find(
    (candidate) => entry !== null && scenarioKeyOf(candidate.scenario) === entry.key,
  )
  if (published === undefined || entry === null || results === undefined) {
    throw new Error(`the legacy pass has no main scenario at CPU ×${cpuSlowdown}`)
  }
  return analyzeScenario(published.header, entry, results)
}
