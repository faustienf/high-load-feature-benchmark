import { recordFromKeys } from '../core/recordFromKeys.ts'
import { componentKinds, derivedNames } from '../core/types.ts'
import type { ComponentKind, DerivedName, Scenario } from '../core/types.ts'
import type {
  ActualVsReference,
  CountTotals,
  RenderCounts,
  RunSummary,
} from '../results/passTypes.ts'

export const pinnedCountsSchemaVersion = 1
export const pinnedCountsFile = 'counts.json'

export type CellCounts = {
  scheduled: number
  delivered: number
  deliveredBoardEvents: number
  totals: CountTotals
  renders: Record<ComponentKind, RenderCounts>
  recomputes: Record<DerivedName, ActualVsReference>
  sideEffects: ActualVsReference
}

export type GateCell = { users: number; scale: number }

export type PinnedCell = GateCell & { counts: CellCounts }

export type PinnedScenario = Pick<
  Scenario,
  'durationMs' | 'startScoreRate' | 'endScoreRate' | 'cpuSlowdown'
>

export type PinnedCounts = {
  schemaVersion: typeof pinnedCountsSchemaVersion
  technology: string
  scenario: PinnedScenario
  cells: PinnedCell[]
}

export type CountsDivergence = { path: string; expected: number; actual: number }

export type CountedRun = Pick<
  RunSummary,
  'delivery' | 'totals' | 'renders' | 'recomputes' | 'sideEffects'
>

const totalNames = [
  'events',
  'sideEffects',
  'mounts',
  'renders',
  'wastedRenders',
  'recomputes',
] as const satisfies readonly (keyof CountTotals)[]

const renderNames = [
  'mounts',
  'renders',
  'wastedRenders',
] as const satisfies readonly (keyof RenderCounts)[]

const pairNames = ['actual', 'reference'] as const satisfies readonly (keyof ActualVsReference)[]

const referenceOnly = ['reference'] as const satisfies readonly (keyof ActualVsReference)[]

const deliveryNames = ['scheduled', 'delivered', 'deliveredBoardEvents'] as const

const scenarioNames = [
  'durationMs',
  'startScoreRate',
  'endScoreRate',
  'cpuSlowdown',
] as const satisfies readonly (keyof PinnedScenario)[]

export function canonicalCounts(counts: CellCounts): CellCounts {
  return {
    scheduled: counts.scheduled,
    delivered: counts.delivered,
    deliveredBoardEvents: counts.deliveredBoardEvents,
    totals: recordFromKeys(totalNames, (name) => counts.totals[name]),
    renders: recordFromKeys(componentKinds, (kind) =>
      recordFromKeys(renderNames, (name) => counts.renders[kind][name]),
    ),
    recomputes: recordFromKeys(derivedNames, (derived) =>
      recordFromKeys(pairNames, (name) => counts.recomputes[derived][name]),
    ),
    sideEffects: recordFromKeys(pairNames, (name) => counts.sideEffects[name]),
  }
}

export function countsOfRun(run: CountedRun): CellCounts {
  return canonicalCounts({ ...run.delivery, ...run })
}

function divergenceIn(
  path: string,
  names: readonly string[],
  expected: Readonly<Record<string, number>>,
  actual: Readonly<Record<string, number>>,
): CountsDivergence | null {
  for (const name of names) {
    const want = expected[name] ?? Number.NaN
    const got = actual[name] ?? Number.NaN
    if (want !== got) return { path: `${path}${name}`, expected: want, actual: got }
  }
  return null
}

function comparedRecomputeNames(name: DerivedName, timerMovedValues: readonly DerivedName[]) {
  return timerMovedValues.includes(name) ? referenceOnly : pairNames
}

function comparedTotalNames(timerMovedValues: readonly DerivedName[]) {
  return timerMovedValues.length === 0
    ? totalNames
    : totalNames.filter((name) => name !== 'recomputes')
}

export function firstCountsDivergence(
  expected: CellCounts,
  actual: CellCounts,
  timerMovedValues: readonly DerivedName[],
): CountsDivergence | null {
  const checks = [
    () =>
      divergenceIn(
        '',
        deliveryNames,
        recordFromKeys(deliveryNames, (name) => expected[name]),
        recordFromKeys(deliveryNames, (name) => actual[name]),
      ),
    ...componentKinds.map(
      (kind) => () =>
        divergenceIn(`renders.${kind}.`, renderNames, expected.renders[kind], actual.renders[kind]),
    ),
    ...derivedNames.map(
      (name) => () =>
        divergenceIn(
          `recomputes.${name}.`,
          comparedRecomputeNames(name, timerMovedValues),
          expected.recomputes[name],
          actual.recomputes[name],
        ),
    ),
    () => divergenceIn('sideEffects.', pairNames, expected.sideEffects, actual.sideEffects),
    () =>
      divergenceIn('totals.', comparedTotalNames(timerMovedValues), expected.totals, actual.totals),
  ]
  for (const check of checks) {
    const divergence = check()
    if (divergence !== null) return divergence
  }
  return null
}

export function describeCell({ users, scale }: GateCell) {
  return `${users} users, scale ${scale}`
}

export function compareCells(left: GateCell, right: GateCell) {
  return left.users - right.users || left.scale - right.scale
}

export function isSameCell(left: GateCell, right: GateCell) {
  return left.users === right.users && left.scale === right.scale
}

export function pinnedScenarioOf(scenario: Scenario): PinnedScenario {
  return recordFromKeys(scenarioNames, (name) => scenario[name])
}

export function pinnedCellFor(pinned: PinnedCounts, scenario: Scenario): PinnedCell | undefined {
  const isPinnedScenario = scenarioNames.every((name) => pinned.scenario[name] === scenario[name])
  if (!isPinnedScenario) return undefined
  return pinned.cells.find((cell) =>
    isSameCell(cell, { users: scenario.userCount, scale: scenario.scale }),
  )
}

export function buildPinnedCounts(
  technology: string,
  scenario: PinnedScenario,
  cells: readonly PinnedCell[],
): PinnedCounts {
  return {
    schemaVersion: pinnedCountsSchemaVersion,
    technology,
    scenario: recordFromKeys(scenarioNames, (name) => scenario[name]),
    cells: [...cells]
      .sort(compareCells)
      .map(({ users, scale, counts }) => ({ users, scale, counts: canonicalCounts(counts) })),
  }
}

export function serializePinnedCounts(pinned: PinnedCounts): string {
  return `${JSON.stringify(buildPinnedCounts(pinned.technology, pinned.scenario, pinned.cells), null, 2)}\n`
}

export class PinnedCountsError extends Error {
  override name = 'PinnedCountsError'
}

type JsonRecord = Readonly<Record<string, unknown>>

function recordAt(value: unknown, path: string): JsonRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new PinnedCountsError(`${path} must be an object`)
  }
  return value as JsonRecord
}

function countAt(record: JsonRecord, name: string, path: string): number {
  const value = record[name]
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new PinnedCountsError(`${path}.${name} must be a whole number of at least 0`)
  }
  return value
}

function countsRecordAt<Name extends string>(
  value: unknown,
  names: readonly Name[],
  path: string,
): Record<Name, number> {
  const record = recordAt(value, path)
  return recordFromKeys(names, (name) => countAt(record, name, path))
}

function readCellCounts(value: unknown, path: string): CellCounts {
  const record = recordAt(value, path)
  const renders = recordAt(record.renders, `${path}.renders`)
  const recomputes = recordAt(record.recomputes, `${path}.recomputes`)
  return {
    ...recordFromKeys(deliveryNames, (name) => countAt(record, name, path)),
    totals: countsRecordAt(record.totals, totalNames, `${path}.totals`),
    renders: recordFromKeys(componentKinds, (kind) =>
      countsRecordAt(renders[kind], renderNames, `${path}.renders.${kind}`),
    ),
    recomputes: recordFromKeys(derivedNames, (name) =>
      countsRecordAt(recomputes[name], pairNames, `${path}.recomputes.${name}`),
    ),
    sideEffects: countsRecordAt(record.sideEffects, pairNames, `${path}.sideEffects`),
  }
}

function readPinnedCell(value: unknown, path: string): PinnedCell {
  const record = recordAt(value, path)
  return {
    users: countAt(record, 'users', path),
    scale: countAt(record, 'scale', path),
    counts: readCellCounts(record.counts, `${path}.counts`),
  }
}

export function readPinnedCounts(value: unknown, technology: string): PinnedCounts {
  const record = recordAt(value, 'counts')
  if (record.schemaVersion !== pinnedCountsSchemaVersion) {
    throw new PinnedCountsError(`counts.schemaVersion must be ${pinnedCountsSchemaVersion}`)
  }
  if (record.technology !== technology) {
    throw new PinnedCountsError(
      `counts.technology must be ${JSON.stringify(technology)}, got ${JSON.stringify(record.technology)}`,
    )
  }
  if (!Array.isArray(record.cells) || record.cells.length === 0) {
    throw new PinnedCountsError('counts.cells must be a list with at least one cell')
  }
  const cells = record.cells.map((cell: unknown, index) =>
    readPinnedCell(cell, `counts.cells[${index}]`),
  )
  return {
    schemaVersion: pinnedCountsSchemaVersion,
    technology,
    scenario: countsRecordAt(record.scenario, scenarioNames, 'counts.scenario'),
    cells,
  }
}
