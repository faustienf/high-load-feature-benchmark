import { checkPassShape } from './passFormat.ts'
import type { Pass } from './passTypes.ts'
import { isSameScenario } from './scenarioList.ts'
import { PassFormatError, childPath } from './shapeChecks.ts'

const rootPath = 'pass'

function scenarioPath(index: number) {
  return childPath(childPath(rootPath, 'scenarios'), index)
}

function requireListedTechnologies(pass: Pass) {
  pass.scenarios.forEach((entry, index) => {
    const resultsPath = childPath(scenarioPath(index), 'resultsByScale')
    for (const [scale, cells] of Object.entries(entry.resultsByScale)) {
      const unlisted = Object.keys(cells).find(
        (technology) => !Object.hasOwn(pass.libraries, technology),
      )
      if (unlisted !== undefined) {
        throw new PassFormatError(
          childPath(childPath(resultsPath, scale), unlisted),
          'technology is missing from libraries',
        )
      }
    }
  })
}

function requireDistinctScenarios(pass: Pass) {
  pass.scenarios.forEach((entry, index) => {
    const firstIndex = pass.scenarios.findIndex((other) =>
      isSameScenario(other.scenario, entry.scenario),
    )
    if (firstIndex !== index) {
      throw new PassFormatError(
        childPath(scenarioPath(index), 'scenario'),
        `repeats the scenario of scenarios[${firstIndex}]`,
      )
    }
  })
}

export function loadPass(json: unknown): Pass {
  const pass = checkPassShape(json, rootPath)
  requireListedTechnologies(pass)
  requireDistinctScenarios(pass)
  return pass
}

export function technologiesOf(pass: Pass): readonly string[] {
  return Object.keys(pass.libraries)
}
