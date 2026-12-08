import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import countsGolden from '../test/golden/counts.json' with { type: 'json' }
import { defaultScenario } from '../src/core/scenario.ts'
import type { DerivedName } from '../src/core/types.ts'
import {
  gateCells,
  goldenRowsFor,
  goldenRunsAt,
  readGoldenCounts,
} from '../src/harness/goldenCounts.ts'
import type { GoldenRun } from '../src/harness/goldenCounts.ts'
import { pinnedCountsFile, readPinnedCounts } from '../src/harness/pinnedCounts.ts'
import type { CellCounts, GateCell, PinnedCounts } from '../src/harness/pinnedCounts.ts'
import type { RunPacing } from '../src/harness/runner/pacing.ts'

export const gateTechnologyVariable = 'STATE_BENCH_TECH'
export const countsOutVariable = 'STATE_BENCH_COUNTS_OUT'
export const recordCountsVariable = 'STATE_BENCH_RECORD_COUNTS'
export const timerMovedValuesVariable = 'STATE_BENCH_TIMER_MOVED_VALUES'

type TimerMovedValuesByTechnology = Readonly<Record<string, readonly DerivedName[]>>

export type GateRow = {
  tech: string
  goldenRows: readonly string[]
  cells: readonly GateCell[]
  pinned: PinnedCounts | null
  timerMovedValues: readonly DerivedName[]
}

export const golden = readGoldenCounts(countsGolden)

export const realtimeCell: GateCell = {
  users: defaultScenario.userCount,
  scale: defaultScenario.scale,
}

export const isRecordingCounts = process.env[recordCountsVariable] === '1'

const technologiesDir = new URL('../src/technologies/', import.meta.url)

export function technologyFolders(): string[] {
  return readdirSync(technologiesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .filter((entry) => existsSync(new URL(`${entry.name}/meta.ts`, technologiesDir)))
    .map((entry) => entry.name)
    .sort()
}

export function selectedTechnologies(): string[] {
  const selected = process.env[gateTechnologyVariable]
  const folders = technologyFolders()
  if (selected === undefined || selected === '') return folders
  if (!folders.includes(selected)) throw new Error(`there is no technology folder ${selected}`)
  return [selected]
}

function timerMovedValuesByTechnology(): TimerMovedValuesByTechnology {
  const listed = process.env[timerMovedValuesVariable] ?? ''
  return listed === '' ? {} : (JSON.parse(listed) as TimerMovedValuesByTechnology)
}

function readPinned(tech: string): PinnedCounts | null {
  const file = new URL(`${tech}/${pinnedCountsFile}`, technologiesDir)
  if (!existsSync(file)) return null
  return readPinnedCounts(JSON.parse(readFileSync(file, 'utf8')), tech)
}

export function gateRows(): GateRow[] {
  const timerMovedValues = timerMovedValuesByTechnology()
  return selectedTechnologies().map((tech) => ({
    tech,
    goldenRows: goldenRowsFor(tech, golden),
    cells: gateCells(golden),
    pinned: readPinned(tech),
    timerMovedValues: timerMovedValues[tech] ?? [],
  }))
}

export function goldenRunsOf(row: GateRow, cell: GateCell): GoldenRun[] {
  return goldenRunsAt(row.tech, cell, golden)
}

export function recordCounts(tech: string, cell: GateCell, pace: RunPacing, counts: CellCounts) {
  const out = process.env[countsOutVariable]
  if (out === undefined || out === '') return
  const dir = join(out, tech)
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, `${cell.users}x${cell.scale}-${pace}.json`),
    `${JSON.stringify(counts, null, 2)}\n`,
  )
}
