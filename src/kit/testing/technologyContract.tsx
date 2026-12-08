import { act } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { expectCommits } from '../../core/expectedCommits.ts'
import { readScenario } from '../../core/scenario.ts'
import { createSchedule } from '../../core/schedule.ts'
import { expectSideEffectRuns } from '../../core/sideEffects.ts'
import { componentKinds, derivedNames } from '../../core/types.ts'
import type { BenchEvent, Schedule, State } from '../../core/types.ts'
import { createMeasure } from '../../harness/measure.ts'
import type { Measure } from '../../harness/measure.ts'
import type { ValidationPoint } from '../../harness/runner/createRunner.ts'
import { createVirtualHost } from '../../harness/testing/virtualHost.ts'
import { createViewValidator } from '../../harness/validateViews.ts'
import { SceneRoot } from '../scene/SceneRoot.tsx'
import { captureLibraryWork } from './capturedLibraryWork.ts'
import type { CapturedLibraryWork } from './capturedLibraryWork.ts'
import { recomputeExceptionOf, technologyHookNames, timerMovedValuesOf } from '../contractNames.ts'
import type { TechnologyBindings, TechnologyMeta } from '../tech.ts'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

export type ContractCheck =
  | 'hooks'
  | 'not-implemented'
  | 'runtime'
  | 'views'
  | 'wasted'
  | 'kinds'
  | 'side-effects'
  | 'recomputes'
  | 'leak'

export type ContractProblem = {
  check: ContractCheck
  where: string
  message: string
  expected?: string
  actual?: string
}

export type ContractCell = { users: number; seconds: number; rate: number; scale: number }

export const contractCells: readonly ContractCell[] = [
  { users: 60, seconds: 8, rate: 100, scale: 1 },
  { users: 60, seconds: 8, rate: 100, scale: 2 },
]

const remountCell: ContractCell = { users: 60, seconds: 4, rate: 100, scale: 1 }
const eventsBeforeRemount = 40
const renderFields = ['mounts', 'renders'] as const

type OpenedScene = { dispatch(event: BenchEvent): void }

type CatchingTree = {
  readonly errors: unknown[]
  dispatch(scene: OpenedScene | undefined, event: BenchEvent): void
  unmount(): void
}

function renderCatching(tree: ReactNode, libraryWork: CapturedLibraryWork): CatchingTree {
  const errors: unknown[] = []
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container, {
    onUncaughtError: (error) => errors.push(error),
    onCaughtError: (error) => errors.push(error),
  })
  function run(work: () => void): boolean {
    try {
      act(work)
      return true
    } catch (error) {
      errors.push(error)
      return false
    }
  }
  function runCapturedLibraryWork() {
    libraryWork.runUntilSettled(run)
  }
  run(() => root.render(tree))
  runCapturedLibraryWork()
  return {
    errors,
    dispatch(scene, event) {
      run(() => scene?.dispatch(event))
      runCapturedLibraryWork()
    },
    unmount() {
      run(() => root.unmount())
      libraryWork.close()
      container.remove()
    },
  }
}

function flattenErrors(errors: readonly unknown[]): unknown[] {
  return errors.flatMap((error) =>
    error instanceof AggregateError ? flattenErrors(error.errors) : [error],
  )
}

function notImplementedPiece(error: unknown): string | null {
  if (!(error instanceof Error) || error.name !== 'NotImplementedError') return null
  const piece: unknown = Reflect.get(error, 'piece')
  return typeof piece === 'string' ? piece : null
}

function describeError(error: unknown) {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error)
}

function problemOfErrors(errors: readonly unknown[], where: string): ContractProblem | null {
  const flat = flattenErrors(errors)
  const pieces = [...new Set(flat.map(notImplementedPiece).filter((piece) => piece !== null))]
  if (pieces.length > 0) {
    return {
      check: 'not-implemented',
      where,
      message: `${pieces.join(', ')} ${pieces.length === 1 ? 'is' : 'are'} not implemented`,
      actual: pieces.join(', '),
    }
  }
  const [first] = flat
  if (first === undefined) return null
  return { check: 'runtime', where, message: `the store or a hook threw ${describeError(first)}` }
}

function scenarioOf({ users, seconds, rate, scale }: ContractCell) {
  return readScenario(
    new URLSearchParams({
      users: String(users),
      seconds: String(seconds),
      rate: String(rate),
      scale: String(scale),
    }),
  )
}

function describeContractCell({ users, seconds, rate, scale }: ContractCell) {
  return `${users} users, ${seconds} s, rate ${rate}, scale ${scale}`
}

function freshMeasure(): Measure {
  const host = createVirtualHost({ hiddenAtMs: null, hasHeap: false })
  return createMeasure({ host, isHighlighting: false })
}

function mountScene(
  bindings: TechnologyBindings,
  measure: Measure,
  schedule: Schedule,
  cell: ContractCell,
) {
  const libraryWork = captureLibraryWork(measure.deferred)
  const scenes: OpenedScene[] = []
  const tree = renderCatching(
    <SceneRoot
      bindings={bindings}
      measure={{ ...measure, deferred: libraryWork.deferred }}
      scenario={scenarioOf(cell)}
      schedule={schedule}
      onOpened={(scene) => scenes.push(scene)}
    />,
    libraryWork,
  )
  return { tree, scene: scenes[0] }
}

export function checkHooks(bindings: unknown): ContractProblem | null {
  const hooks: unknown = typeof bindings === 'object' ? Reflect.get(bindings ?? {}, 'hooks') : null
  const open: unknown = typeof bindings === 'object' ? Reflect.get(bindings ?? {}, 'open') : null
  if (typeof hooks !== 'object' || hooks === null || typeof open !== 'function') {
    return {
      check: 'hooks',
      where: 'bindings.tsx',
      message: 'the default export must be the result of defineBindings({ createStore, ...hooks })',
    }
  }
  const missing = technologyHookNames.filter(
    (name) => typeof Reflect.get(hooks, name) !== 'function',
  )
  if (missing.length === 0) return null
  return {
    check: 'hooks',
    where: 'bindings.tsx',
    message: `defineBindings gets no ${missing.join(', ')}`,
    expected: `all ${technologyHookNames.length} hooks`,
    actual: `no ${missing.join(', ')}`,
  }
}

function playSchedule(
  tree: CatchingTree,
  scene: OpenedScene,
  measure: Measure,
  schedule: Schedule,
  cell: ContractCell,
): ContractProblem | null {
  const where = describeContractCell(cell)
  const validate = createViewValidator(measure, cell.scale)
  const viewsProblem = (state: State, point: ValidationPoint): ContractProblem | null => {
    const [mismatch] = validate(state, point)
    if (mismatch === undefined) return null
    return { check: 'views', where, message: `a component shows a wrong value ${mismatch}` }
  }
  let checkpointIndex = 0
  for (let eventIndex = 0; eventIndex <= schedule.events.length; eventIndex += 1) {
    for (
      let checkpoint = schedule.checkpoints[checkpointIndex];
      checkpoint?.eventIndex === eventIndex;
      checkpoint = schedule.checkpoints[checkpointIndex]
    ) {
      const point: ValidationPoint = {
        kind: 'checkpoint',
        index: checkpointIndex,
        atMs: checkpoint.atMs,
      }
      const problem = viewsProblem(checkpoint.state, point)
      if (problem !== null) return problem
      checkpointIndex += 1
    }
    const scheduled = schedule.events[eventIndex]
    if (scheduled === undefined) break
    measure.countEvent(scheduled.touches)
    tree.dispatch(scene, scheduled.event)
    const thrown = problemOfErrors(
      tree.errors,
      `${where}, event ${eventIndex} (${scheduled.event.type})`,
    )
    if (thrown !== null) return thrown
  }
  return viewsProblem(schedule.finalState, { kind: 'final' })
}

function wastedProblem(measure: Measure, where: string): ContractProblem | null {
  const renders = measure.readRenderTotals()
  const kind = componentKinds.find((each) => renders[each].wastedRenders > 0)
  if (kind === undefined) return null
  return {
    check: 'wasted',
    where: `${where}: ${kind}`,
    message: `${kind} rendered again with a view equal to its last one`,
    expected: '0 wasted renders',
    actual: `${renders[kind].wastedRenders} wasted renders`,
  }
}

function kindsProblem(
  measure: Measure,
  schedule: Schedule,
  cell: ContractCell,
): ContractProblem | null {
  const renders = measure.readRenderTotals()
  const expected = expectCommits(schedule, cell.scale)
  for (const kind of componentKinds) {
    for (const field of renderFields) {
      if (renders[kind][field] === expected[kind][field]) continue
      return {
        check: 'kinds',
        where: `${describeContractCell(cell)}: ${kind} ${field}`,
        message: `${kind} committed a different number of ${field} than the views require`,
        expected: String(expected[kind][field]),
        actual: String(renders[kind][field]),
      }
    }
  }
  return null
}

function describeRuns(runs: number) {
  return `${runs} ${runs === 1 ? 'run' : 'runs'}`
}

function sideEffectsProblem(
  measure: Measure,
  schedule: Schedule,
  where: string,
): ContractProblem | null {
  const events = schedule.events.map((scheduled) => scheduled.event)
  for (const { sideEffect, runs } of expectSideEffectRuns(schedule.sideEffects, events)) {
    const actual = measure.readSideEffectRuns(sideEffect.id)
    if (actual === runs) continue
    return {
      check: 'side-effects',
      where: `${where}: side effect ${sideEffect.id} (${sideEffect.kind}) of feature ${sideEffect.featureId}`,
      message: 'a side effect must run exactly once per requestDone of its feature',
      expected: describeRuns(runs),
      actual: describeRuns(actual),
    }
  }
  return null
}

function recomputesProblem(
  measure: Measure,
  meta: TechnologyMeta,
  where: string,
): ContractProblem | null {
  const recomputes = measure.readRecomputes()
  const hasRecomputeException = recomputeExceptionOf(meta.exceptions) !== null
  const timerMovedValues = timerMovedValuesOf(meta)
  for (const name of derivedNames) {
    const { actual, reference } = recomputes[name]
    const mayExceedReference = hasRecomputeException || timerMovedValues.includes(name)
    const isNeverDerived = reference > 0 && actual === 0
    const isOff = mayExceedReference ? actual < reference : actual !== reference
    if (!isNeverDerived && !isOff) continue
    return {
      check: 'recomputes',
      where: `${where}: ${name}`,
      message: isNeverDerived
        ? `${name} is never computed through derive.${name}`
        : mayExceedReference
          ? `${name} is recomputed less often than its inputs change`
          : `${name} must be recomputed exactly when one of its inputs changes`,
      expected: mayExceedReference ? `at least ${reference}` : String(reference),
      actual: String(actual),
    }
  }
  return null
}

export function checkContractCell(
  bindings: TechnologyBindings,
  meta: TechnologyMeta,
  cell: ContractCell,
): ContractProblem | null {
  const where = describeContractCell(cell)
  const schedule = createSchedule(scenarioOf(cell))
  const measure = freshMeasure()
  const { tree, scene } = mountScene(bindings, measure, schedule, cell)
  try {
    const thrown = problemOfErrors(tree.errors, `${where}, mount`)
    if (thrown !== null) return thrown
    if (scene === undefined) {
      return { check: 'runtime', where, message: 'the scene never reported its store' }
    }
    const validate = createViewValidator(measure, cell.scale)
    const [mismatch] = validate(schedule.initialState, { kind: 'replay', delivered: 0 })
    if (mismatch !== undefined) {
      return { check: 'views', where, message: `the first render shows a wrong value ${mismatch}` }
    }
    measure.resetCounts()
    return (
      playSchedule(tree, scene, measure, schedule, cell) ??
      wastedProblem(measure, where) ??
      kindsProblem(measure, schedule, cell) ??
      sideEffectsProblem(measure, schedule, where) ??
      recomputesProblem(measure, meta, where)
    )
  } finally {
    tree.unmount()
  }
}

export function checkContract(
  bindings: unknown,
  meta: TechnologyMeta,
  cells: readonly ContractCell[] = contractCells,
): ContractProblem | null {
  const hooksProblem = checkHooks(bindings)
  if (hooksProblem !== null) return hooksProblem
  const checked = bindings as TechnologyBindings
  for (const cell of cells) {
    const problem = checkContractCell(checked, meta, cell)
    if (problem !== null) return problem
  }
  return null
}

function counting(bindings: TechnologyBindings) {
  const counts = { opened: 0, disposed: 0 }
  const counted: TechnologyBindings = {
    hooks: bindings.hooks,
    wrapComponent: bindings.wrapComponent,
    open(input) {
      counts.opened += 1
      const store = bindings.open(input)
      return {
        dispatch: store.dispatch,
        provide: store.provide,
        dispose() {
          counts.disposed += 1
          store.dispose()
        },
      }
    },
  }
  return { counted, readCounts: () => ({ ...counts }) }
}

function leak(message: string, expected?: string, actual?: string): ContractProblem {
  return { check: 'leak', where: 'mount, unmount, mount', message, expected, actual }
}

export function checkRemount(bindings: TechnologyBindings): ContractProblem | null {
  const schedule = createSchedule(scenarioOf(remountCell))
  const measure = freshMeasure()
  const { counted, readCounts } = counting(bindings)
  const first = mountScene(counted, measure, schedule, remountCell)
  for (const scheduled of schedule.events.slice(0, eventsBeforeRemount)) {
    first.tree.dispatch(first.scene, scheduled.event)
  }
  first.tree.unmount()
  const firstErrors = problemOfErrors(first.tree.errors, 'first mount')
  if (firstErrors !== null) return firstErrors
  const afterFirst = readCounts()
  if (afterFirst.opened !== 1 || afterFirst.disposed !== 1) {
    return leak(
      'unmounting must dispose the store it opened',
      'opened 1, disposed 1',
      `opened ${afterFirst.opened}, disposed ${afterFirst.disposed}`,
    )
  }
  const kept = componentKinds.find((kind) => measure.readRendered(kind).length > 0)
  if (kept !== undefined) return leak(`${kept} views stay registered after unmount`)

  const second = mountScene(counted, measure, schedule, remountCell)
  try {
    const secondErrors = problemOfErrors(second.tree.errors, 'second mount')
    if (secondErrors !== null) return secondErrors
    const validate = createViewValidator(measure, remountCell.scale)
    const [mismatch] = validate(schedule.initialState, { kind: 'replay', delivered: 0 })
    if (mismatch !== undefined) {
      return leak(
        `the second mount shows state left by the first one: ${mismatch}`,
        'the initial state of the schedule',
        `state after ${eventsBeforeRemount} events of the first mount`,
      )
    }
  } finally {
    second.tree.unmount()
  }
  const { disposed } = readCounts()
  if (disposed !== 2) {
    return leak('unmounting must dispose the store it opened', 'disposed 2', `disposed ${disposed}`)
  }
  return null
}
