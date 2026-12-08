import { describe, expect, test } from 'vitest'
import passJson from '../../../results/passes/legacy-poc/pass.json' with { type: 'json' }
import { defaultScenario } from '../../core/scenario.ts'
import { loadPass } from '../../results/loadPass.ts'
import { readDataIndex, readScenarioResults } from './publishedData.ts'
import { publishPasses, scenarioKeyOf } from './publishPasses.ts'

const pass = loadPass(passJson)

function roundTrip(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value))
}

describe('scenario keys', () => {
  test('name the users and the CPU slowdown', () => {
    expect(scenarioKeyOf({ ...defaultScenario, userCount: 1600, cpuSlowdown: 4 })).toBe(
      'users-1600-cpu-4',
    )
  })

  test('add the length and the rates when they differ from the default load', () => {
    expect(scenarioKeyOf({ ...defaultScenario, durationMs: 10_000, endScoreRate: 900 })).toBe(
      'users-400-cpu-1-10s-rate-50-900',
    )
  })
})

describe('published data', () => {
  const { index, files } = publishPasses([pass])

  test('lists every scenario of the pass with its file', () => {
    const [published] = index.passes
    expect(published?.header.id).toBe('legacy-poc')
    expect(published?.scenarios.map((entry) => entry.key)).toEqual([
      'users-400-cpu-1',
      'users-100-cpu-1',
      'users-1600-cpu-1',
      'users-400-cpu-4',
    ])
    expect(published?.scenarios[0]).toMatchObject({
      scales: [1, 2, 3, 4],
      runsPerCell: 3,
      file: 'legacy-poc/users-400-cpu-1.json',
    })
    expect(files.map((file) => file.path)).toEqual([
      ...(published?.scenarios.map((entry) => entry.file) ?? []),
      'legacy-poc/pass.json',
    ])
  })

  test('lists the whole pass and every scenario file as downloads with their sizes', () => {
    const [published] = index.passes
    expect(published?.downloads.map(({ kind, key, file }) => ({ kind, key, file }))).toEqual([
      { kind: 'pass', key: 'legacy-poc', file: 'legacy-poc/pass.json' },
      ...(published?.scenarios.map((entry) => ({
        kind: 'scenario',
        key: entry.key,
        file: entry.file,
      })) ?? []),
    ])
    for (const download of published?.downloads ?? []) {
      const json = files.find((file) => file.path === download.file)?.json ?? ''
      expect(download.bytes).toBe(new TextEncoder().encode(json).length)
    }
  })

  test('publishes the whole pass in the form the strict loader returns', () => {
    const passFile = files.find((file) => file.path === 'legacy-poc/pass.json')
    expect(loadPass(JSON.parse(passFile?.json ?? 'null'))).toEqual(pass)
  })

  test('reads back what it wrote', () => {
    const readIndex = readDataIndex(roundTrip(index))
    expect(readIndex).toEqual(index)
    const [published] = readIndex.passes
    const [entry] = published?.scenarios ?? []
    const [file] = files
    if (entry === undefined || file === undefined) throw new Error('nothing was published')
    expect(readScenarioResults(entry, JSON.parse(file.json))).toEqual(pass.scenarios[0])
  })

  test('publishes every scenario in the form the strict loader returns', () => {
    for (const { header, scenarios } of index.passes) {
      for (const entry of scenarios) {
        const published: unknown = JSON.parse(
          files.find((file) => file.path === entry.file)?.json ?? 'null',
        )
        const [strict] = loadPass({ ...header, scenarios: [published] }).scenarios
        expect(strict).toEqual(published)
      }
    }
  })

  test('rejects a scenario file without results', () => {
    const [entry] = index.passes[0]?.scenarios ?? []
    if (entry === undefined) throw new Error('nothing was published')
    expect(() => readScenarioResults(entry, { scenario: entry.scenario })).toThrow(/savedAt/)
  })

  test('rejects an index with a broken download', () => {
    const broken = roundTrip(index) as { passes: Array<{ downloads: Array<{ bytes: unknown }> }> }
    const [download] = broken.passes[0]?.downloads ?? []
    if (download !== undefined) download.bytes = '12 kB'
    expect(() => readDataIndex(broken)).toThrow(/downloads\[0\]\.bytes/)
  })

  test('rejects an index with a broken pass header', () => {
    const broken = roundTrip(index) as { passes: Array<{ header: { build: unknown } }> }
    const [first] = broken.passes
    if (first !== undefined) first.header.build = 'production'
    expect(() => readDataIndex(broken)).toThrow(/build/)
  })

  test('rejects a pass id that cannot name a folder', () => {
    expect(() => publishPasses([{ ...pass, id: '../elsewhere' }])).toThrow(/Pass id/)
  })
})
