import { describe, expect, it } from 'vitest'
import { passScenarioLike } from '../../../analysis/testing/goldenCases.ts'
import type { PassDownload, ScenarioEntry } from '../../data/publishedData.ts'
import type { EnvironmentTally } from './dataFacts.ts'
import { savedRangeText } from '../../format/dateText.ts'
import {
  detailsRunsText,
  environmentTally,
  fileNameOf,
  fileSizeText,
  harnessText,
  hiddenTabText,
  highlightingText,
  heapReadingsText,
  scenarioDetails,
  scenarioDownloads,
  scenarioTitle,
} from './dataFacts.ts'

function entryFor(key: string, userCount: number, cpuSlowdown: number, savedAt: string) {
  return {
    key,
    scenario: { durationMs: 30000, startScoreRate: 50, endScoreRate: 500, userCount, cpuSlowdown },
    savedAt,
    scales: userCount === 400 ? [1, 2, 3, 4] : [1],
    runsPerCell: 3,
    file: `pass/${key}.json`,
  } satisfies ScenarioEntry
}

const entries = [
  entryFor('users-400-cpu-1', 400, 1, '2026-12-01T21:36:33.170Z'),
  entryFor('users-100-cpu-1', 100, 1, '2026-12-01T21:49:39.445Z'),
  entryFor('users-400-cpu-4', 400, 4, '2026-12-02T17:52:21.903Z'),
]

const tally: EnvironmentTally = {
  runs: 28,
  gcExposed: 28,
  preciseMemory: 28,
  highlighting: 0,
  hidden: 0,
  buildModes: ['production'],
}

describe('environmentTally', () => {
  const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
  const technologies = Object.keys(resultsByScale[1] ?? {})

  it('counts the environment of every details run', () => {
    expect(environmentTally(resultsByScale, technologies)).toEqual(tally)
  })

  it('counts only the libraries shown', () => {
    const shown = technologies.slice(1)
    expect(environmentTally(resultsByScale, shown).runs).toBe(tally.runs - 4)
  })
})

describe('environment texts', () => {
  it('reads a clean pass in a few words', () => {
    expect(heapReadingsText(tally)).toBe('window.gc and precise memory info in all 28 runs')
    expect(highlightingText(tally)).toBe('off')
    expect(hiddenTabText(tally)).toBe('never')
  })

  it('counts the runs that miss something', () => {
    const mixed = { ...tally, gcExposed: 20, highlighting: 2, hidden: 1 }
    expect(heapReadingsText(mixed)).toBe(
      'window.gc in 20 of 28 runs, precise memory info in all 28 runs',
    )
    expect(highlightingText(mixed)).toBe('on in 2 of 28 runs, which adds work')
    expect(hiddenTabText(mixed)).toBe('in 1 of 28 runs, which do not count')
  })

  it('names the scenario whose details runs it counts', () => {
    expect(detailsRunsText(tally, { userCount: 400, cpuSlowdown: 4 })).toBe(
      '400 users, CPU ×4: 28 runs',
    )
    expect(detailsRunsText({ ...tally, runs: 1 }, { userCount: 1600, cpuSlowdown: 1 })).toBe(
      '1,600 users, CPU ×1: one run',
    )
  })

  it('says when no run could read the heap', () => {
    expect(heapReadingsText({ ...tally, gcExposed: 0, preciseMemory: 0 })).toContain(
      'no heap readings',
    )
  })
})

describe('savedRangeText', () => {
  it('spans the dates the scenarios were saved', () => {
    expect(savedRangeText(entries)).toMatch(/^Dec 1\s–\s2, 2026$/u)
    expect(savedRangeText(entries.slice(0, 2))).toBe('Dec 1, 2026')
    expect(savedRangeText([])).toBeNull()
  })
})

describe('fileSizeText', () => {
  it('prints kilobytes, and megabytes from a thousand of them', () => {
    expect(fileSizeText(395012)).toBe('395 kB')
    expect(fileSizeText(200)).toBe('1 kB')
    expect(fileSizeText(2_450_000)).toBe('2.5 MB')
  })
})

describe('harnessText', () => {
  it('names the Run page for its stored harness id and prints the others as they are', () => {
    expect(harnessText('lab')).toBe('Run page')
    expect(harnessText('bench')).toBe('bench')
    expect(harnessText('bench-iframe')).toBe('bench-iframe')
  })

  it('names the harness of the first pass in the words of its notice', () => {
    expect(harnessText('legacy-poc')).toBe('original proof of concept')
  })
})

describe('scenario downloads', () => {
  const downloads: PassDownload[] = [
    { kind: 'pass', key: 'pass', file: 'pass/pass.json', bytes: 1 },
    ...entries.map((entry) => ({
      kind: 'scenario' as const,
      key: entry.key,
      file: entry.file,
      bytes: 1,
    })),
  ]

  it('lists scenario files by CPU, then by user count', () => {
    expect(scenarioDownloads(downloads, entries).map(({ download }) => download.key)).toEqual([
      'users-100-cpu-1',
      'users-400-cpu-1',
      'users-400-cpu-4',
    ])
  })

  it('names a scenario by its users and CPU', () => {
    expect(scenarioTitle(entryFor('users-1600-cpu-1', 1600, 1, '2026-12-01T00:00:00Z'))).toBe(
      '1,600 users · CPU ×1',
    )
    expect(scenarioDetails(entryFor('users-400-cpu-1', 400, 1, '2026-12-01T21:36:33Z'))).toEqual([
      'scales 1–4',
      '3 runs per cell',
      'saved Dec 1, 2026',
    ])
  })

  it('shows the file name without its folder', () => {
    expect(fileNameOf('legacy-poc/users-400-cpu-1.json')).toBe('users-400-cpu-1.json')
  })
})
