import { requestDurationMs } from './appLoad.ts'
import { drawStreamEvent } from './events.ts'
import { itemAt } from './itemAt.ts'
import { appSeed, boardSeed, createRandom } from './random.ts'
import { createSideEffects } from './sideEffects.ts'
import { applyEvent, createInitialState } from './state.ts'
import { appStreams, createTicks } from './ticks.ts'
import type { StreamName } from './ticks.ts'
import { createDerivedInputsReader, listTouchedDerived } from './touches.ts'
import type { DerivedInputs } from './touches.ts'
import type { BenchEvent, Checkpoint, Scenario, Schedule, ScheduledEvent, State } from './types.ts'

export const checkpointDelayMs = 1000

type PendingRequest = {
  doneAtMs: number
  featureId: number
}

type ScheduleDraft = {
  state: State
  inputs: DerivedInputs
  readInputs: (state: State) => DerivedInputs
  events: ScheduledEvent[]
  checkpoints: Checkpoint[]
  checkpointQueue: number[]
  requestQueue: PendingRequest[]
  unreadAtMs: number[]
}

function startDraft(initialState: State): ScheduleDraft {
  const readInputs = createDerivedInputsReader()
  return {
    state: initialState,
    inputs: readInputs(initialState),
    readInputs,
    events: [],
    checkpoints: [],
    checkpointQueue: [],
    requestQueue: [],
    unreadAtMs: [],
  }
}

function emitCheckpointsDueBy(draft: ScheduleDraft, atMs: number) {
  while (draft.checkpointQueue.length > 0 && itemAt(draft.checkpointQueue, 0) <= atMs) {
    const checkpointAtMs = itemAt(draft.checkpointQueue, 0)
    draft.checkpointQueue.shift()
    draft.checkpoints.push({
      eventIndex: draft.events.length,
      atMs: checkpointAtMs,
      state: draft.state,
    })
  }
}

function queueFollowUps(draft: ScheduleDraft, atMs: number, event: BenchEvent) {
  if (event.type === 'unread') draft.unreadAtMs.push(atMs)
  if (event.type === 'requestStart') {
    draft.requestQueue.push({ doneAtMs: atMs + requestDurationMs, featureId: event.id })
  }
  if (event.type === 'filter' || event.type === 'sort') {
    draft.checkpointQueue.push(atMs + checkpointDelayMs)
  }
}

function recordEvent(draft: ScheduleDraft, atMs: number, event: BenchEvent) {
  emitCheckpointsDueBy(draft, atMs)
  const nextState = applyEvent(draft.state, event)
  const nextInputs = draft.readInputs(nextState)
  draft.events.push({ atMs, event, touches: listTouchedDerived(draft.inputs, nextInputs) })
  queueFollowUps(draft, atMs, event)
  draft.state = nextState
  draft.inputs = nextInputs
}

function completeRequestsDueBy(draft: ScheduleDraft, atMs: number) {
  while (draft.requestQueue.length > 0 && itemAt(draft.requestQueue, 0).doneAtMs <= atMs) {
    const { doneAtMs, featureId } = itemAt(draft.requestQueue, 0)
    draft.requestQueue.shift()
    const data = itemAt(draft.state.features, featureId).data + 1
    recordEvent(draft, doneAtMs, { type: 'requestDone', id: featureId, data })
  }
}

function createStreamCounter() {
  const counts = new Map<StreamName, number>()
  return (stream: StreamName) => {
    const index = counts.get(stream) ?? 0
    counts.set(stream, index + 1)
    return index
  }
}

export function createSchedule(scenario: Scenario): Schedule {
  const boardRandom = createRandom(boardSeed)
  const appRandom = createRandom(appSeed)
  const initialState = createInitialState(boardRandom, appRandom, scenario)
  const draft = startDraft(initialState)
  const nextStreamIndex = createStreamCounter()

  for (const { atMs, stream } of createTicks(scenario)) {
    completeRequestsDueBy(draft, atMs)
    const random = appStreams.has(stream) ? appRandom : boardRandom
    const index = nextStreamIndex(stream)
    const event = drawStreamEvent(stream, { random, state: draft.state, index })
    if (event !== null) recordEvent(draft, atMs, event)
  }
  completeRequestsDueBy(draft, scenario.durationMs)

  return {
    sideEffects: createSideEffects(scenario.scale, initialState.features.length),
    initialState,
    events: draft.events,
    checkpoints: draft.checkpoints,
    finalState: draft.state,
    unreadAtMs: draft.unreadAtMs,
  }
}
