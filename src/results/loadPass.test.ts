import { describe, expect, it } from 'vitest'
import passJson from '../../results/passes/legacy-poc/pass.json' with { type: 'json' }
import { loadPass, technologiesOf } from './loadPass.ts'
import { PassFormatError } from './shapeChecks.ts'

type JsonPath = ReadonlyArray<string | number>

const passText = JSON.stringify(passJson)

const freshJson = (): unknown => JSON.parse(passText)

const containerAt = (root: unknown, path: JsonPath): Record<string | number, unknown> => {
  const container = path.reduce<unknown>(
    (node, key) => (node as Record<string | number, unknown>)[key],
    root,
  )
  if (typeof container !== 'object' || container === null) {
    throw new Error(`nothing to edit at ${path.join('/')}`)
  }
  return container as Record<string | number, unknown>
}

const withValue = (path: JsonPath, key: string | number, value: unknown) => {
  const json = freshJson()
  containerAt(json, path)[key] = value
  return json
}

const withoutKey = (path: JsonPath, key: string) => {
  const json = freshJson()
  delete containerAt(json, path)[key]
  return json
}

const errorOf = (json: unknown) => {
  try {
    loadPass(json)
  } catch (error) {
    if (error instanceof PassFormatError) return { path: error.path, message: error.message }
    throw error
  }
  throw new Error('the pass loaded without an error')
}

const firstRunPath: JsonPath = ['scenarios', 0, 'resultsByScale', '1', 'reatom', 'runs', 0]
const detailsRunPath: JsonPath = ['scenarios', 0, 'resultsByScale', '1', 'reatom', 'runs', 2]

describe('loadPass', () => {
  it('loads the legacy pass without changing a single value or key order', () => {
    expect(JSON.stringify(loadPass(freshJson()))).toBe(passText)
  })

  it('lists technologies in the order of the libraries metadata', () => {
    expect(technologiesOf(loadPass(freshJson()))).toEqual([
      'reatom',
      'redux',
      'jotai',
      'nanostores',
      'zustand',
      'xstate',
      'tanstack-query',
    ])
  })

  it.each([
    {
      corruption: 'a count stored as a string',
      json: () => withValue(firstRunPath, 'delivered', '11614'),
      path: 'pass.scenarios[0].resultsByScale["1"].reatom.runs[0].delivered',
      message: 'expected a finite number, got string',
    },
    {
      corruption: 'a fractional count',
      json: () => withValue(firstRunPath, 'scheduled', 11614.5),
      path: 'pass.scenarios[0].resultsByScale["1"].reatom.runs[0].scheduled',
      message: 'expected a non-negative integer, got 11614.5',
    },
    {
      corruption: 'a missing component kind in the summary',
      json: () => withoutKey([...detailsRunPath, 'details', 'summary', 'renders'], 'card'),
      path: 'pass.scenarios[0].resultsByScale["1"].reatom.runs[2].details.summary.renders.card',
      message: 'missing',
    },
    {
      corruption: 'a key from another domain',
      json: () => withValue(firstRunPath, 'peakScore', 1),
      path: 'pass.scenarios[0].resultsByScale["1"].reatom.runs[0].peakScore',
      message: 'unknown key',
    },
    {
      corruption: 'a sample without a load',
      json: () => withValue([...detailsRunPath, 'details', 'samples', 4], 'loadPercent', null),
      path: 'pass.scenarios[0].resultsByScale["1"].reatom.runs[2].details.samples[4].loadPercent',
      message: 'expected a finite number, got null',
    },
    {
      corruption: 'a scale that is not a positive integer',
      json: () => withValue(['scenarios', 1, 'resultsByScale'], '0', {}),
      path: 'pass.scenarios[1].resultsByScale["0"]',
      message: 'scale keys are integers from 1 to 4',
    },
    {
      corruption: 'a scale above the largest one',
      json: () => withValue(['scenarios', 1, 'resultsByScale'], '5', {}),
      path: 'pass.scenarios[1].resultsByScale["5"]',
      message: 'scale keys are integers from 1 to 4',
    },
    {
      corruption: 'a technology without library versions',
      json: () =>
        withValue(['scenarios', 2, 'resultsByScale', '1'], 'unlisted-store', {
          runs: [],
          failedRuns: 1,
        }),
      path: 'pass.scenarios[2].resultsByScale["1"]["unlisted-store"]',
      message: 'technology is missing from libraries',
    },
    {
      corruption: 'a date that is not ISO 8601',
      json: () => withValue(['scenarios', 3], 'savedAt', '02.12.2026'),
      path: 'pass.scenarios[3].savedAt',
      message: 'expected an ISO 8601 UTC timestamp, got "02.12.2026"',
    },
    {
      corruption: 'an unknown schema version',
      json: () => withValue([], 'schemaVersion', 3),
      path: 'pass.schemaVersion',
      message: 'expected 1 or 2, got 3',
    },
    {
      corruption: 'runs that are not a list',
      json: () => withValue(['scenarios', 0, 'resultsByScale', '2', 'jotai'], 'runs', {}),
      path: 'pass.scenarios[0].resultsByScale["2"].jotai.runs',
      message: 'expected an array, got object',
    },
    {
      corruption: 'a repeated scenario',
      json: () => {
        const json = freshJson()
        const scenarios = containerAt(json, ['scenarios'])
        scenarios[1] = scenarios[0]
        return json
      },
      path: 'pass.scenarios[1].scenario',
      message: 'repeats the scenario of scenarios[0]',
    },
  ])('rejects $corruption with the path to it', ({ json, path, message }) => {
    expect(errorOf(json())).toEqual({ path, message: `${path}: ${message}` })
  })

  it('rejects something that is not a pass at all', () => {
    expect(errorOf([])).toEqual({ path: 'pass', message: 'pass: expected an object, got array' })
    expect(errorOf(null).path).toBe('pass')
  })
})
