import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { expectCommits } from '../src/core/expectedCommits.ts'
import { readScenario } from '../src/core/scenario.ts'
import { createSchedule } from '../src/core/schedule.ts'
import { componentKinds } from '../src/core/types.ts'
import {
  countsOfRun,
  describeCell,
  firstCountsDivergence,
  isSameCell,
} from '../src/harness/pinnedCounts.ts'
import type { CellCounts, GateCell } from '../src/harness/pinnedCounts.ts'
import type { HarnessSummary } from '../src/harness/runner/createRunner.ts'
import type { RunPacing } from '../src/harness/runner/pacing.ts'
import { captureBench, expectCleanRun, runUrl } from './benchPage.ts'
import {
  gateRows,
  golden,
  goldenRunsOf,
  isRecordingCounts,
  realtimeCell,
  recordCounts,
} from './gatePlan.ts'
import type { GateRow } from './gatePlan.ts'

type CountCell = GateCell & { tech: string; pace: RunPacing }

const longestCountRunMs = 300_000
const countTestMarginMs = 20_000

const rows = gateRows()

async function runCountCell(page: Page, cell: CountCell): Promise<HarnessSummary> {
  test.setTimeout(longestCountRunMs + countTestMarginMs)
  const bench = await captureBench(page)
  const { pace } = cell
  const runId = `gate-${cell.tech}-${cell.users}-${cell.scale}-${pace}`
  await page.goto(
    runUrl({
      tech: cell.tech,
      mode: 'count',
      users: String(cell.users),
      scale: String(cell.scale),
      pace,
      runId,
    }),
  )
  await bench.next('done', longestCountRunMs)
  const done = expectCleanRun(bench.messages, {
    runId,
    mode: 'count',
    minSamples: pace === 'realtime' ? 30 : 0,
    technology: cell.tech,
    allowsFewUnattributedCommits: true,
  })
  expect(bench.consoleErrors).toEqual([])
  recordCounts(cell.tech, cell, pace, countsOfRun(done.summary))
  if (!isRecordingCounts) {
    const verdict = done.summary.unattributedCommits === 0 ? 'pass' : 'fail'
    await expect(page.locator('[data-count-report]')).toHaveAttribute('data-count-report', verdict)
  }
  const { totals, recomputes, delivery } = done.summary
  test.info().annotations.push({
    type: 'counts',
    description: JSON.stringify({ ...cell, delivery, totals, recomputes }),
  })
  return done.summary
}

function describeDivergence(
  source: string,
  row: GateRow,
  cell: GateCell,
  expected: CellCounts,
  actual: CellCounts,
) {
  const divergence = firstCountsDivergence(expected, actual, row.timerMovedValues)
  if (divergence === null) return null
  const { path, expected: want, actual: got } = divergence
  return `${source} at ${describeCell(cell)}: ${path} expected ${want}, actual ${got}`
}

function expectGateCounts(summary: HarnessSummary, row: GateRow, cell: GateCell) {
  const counts = countsOfRun(summary)

  const schedule = createSchedule(
    readScenario(new URLSearchParams({ users: String(cell.users), scale: String(cell.scale) })),
  )
  const expected = expectCommits(schedule, cell.scale)
  for (const kind of componentKinds) {
    expect(summary.renders[kind], kind).toEqual({ ...expected[kind], wastedRenders: 0 })
  }
  expect(summary.totals.events).toBe(summary.delivery.scheduled)
  expect(summary.mismatchCount).toBe(0)

  for (const run of goldenRunsOf(row, cell)) {
    expect(describeDivergence(`golden ${run.row}`, row, cell, run.counts, counts)).toBeNull()
  }
  for (const [name, { actual, reference }] of Object.entries(counts.recomputes)) {
    expect(actual, `recomputes.${name}`).toBeGreaterThanOrEqual(reference)
  }
  expect(counts.sideEffects.actual, 'sideEffects').toBe(counts.sideEffects.reference)
  if (isRecordingCounts || row.pinned === null) return
  const pinned = row.pinned.cells.find((each) => isSameCell(each, cell))
  if (pinned === undefined) throw new Error(`${row.tech}/counts.json pins no ${describeCell(cell)}`)
  expect(describeDivergence(`${row.tech}/counts.json`, row, cell, pinned.counts, counts)).toBeNull()
}

test('gates every technology folder on its cells with pinned counts', () => {
  expect(rows.length).toBeGreaterThan(0)
  for (const row of rows) {
    expect(row.cells, row.tech).toContainEqual(realtimeCell)
    expect(row.cells.length, row.tech).toBeGreaterThan(1)
    if (isRecordingCounts) continue
    const missing = `src/technologies/${row.tech}/counts.json is missing; pnpm verify:tech ${row.tech} writes it`
    expect(row.pinned, missing).not.toBeNull()
    expect(row.pinned?.scenario, row.tech).toEqual(golden.scenario)
    expect(
      row.pinned?.cells.map(({ users, scale }) => ({ users, scale })),
      row.tech,
    ).toEqual(row.cells)
  }
})

function checkedAgainst(row: GateRow, cell: GateCell) {
  const pinned = isRecordingCounts ? 'the expected commits' : 'the pinned counts'
  const countedRows = goldenRunsOf(row, cell).map((run) => run.row)
  if (countedRows.length === 0) return pinned
  const plural = countedRows.length === 1 ? 'row' : 'rows'
  return `the golden ${countedRows.join(' and ')} ${plural} and ${pinned}`
}

for (const row of rows) {
  const { tech } = row

  test.describe.serial(`${tech} at 400 users, scale 1`, () => {
    let realtimeAt400: CellCounts | null = null

    test(`realtime count matches ${checkedAgainst(row, realtimeCell)}`, async ({ page }) => {
      const summary = await runCountCell(page, { tech, ...realtimeCell, pace: 'realtime' })
      realtimeAt400 = countsOfRun(summary)
      expectGateCounts(summary, row, realtimeCell)
    })

    test('drain count equals the realtime count', async ({ page }) => {
      if (realtimeAt400 === null) {
        throw new Error('the realtime count at 400 users did not run first')
      }
      const realtime = realtimeAt400
      const summary = await runCountCell(page, { tech, ...realtimeCell, pace: 'drain' })
      const drain = countsOfRun(summary)
      expect(describeDivergence('drain vs realtime', row, realtimeCell, realtime, drain)).toBeNull()
      expectGateCounts(summary, row, realtimeCell)
    })
  })
}

for (const row of rows) {
  const { tech } = row
  const drainCells = row.cells.filter((cell) => !isSameCell(cell, realtimeCell))

  for (const cell of drainCells) {
    test(`${tech} drain count at ${describeCell(cell)} matches ${checkedAgainst(row, cell)}`, async ({
      page,
    }) => {
      const summary = await runCountCell(page, { tech, ...cell, pace: 'drain' })
      expectGateCounts(summary, row, cell)
    })
  }
}
