import { createActor } from 'xstate'
import type { ActorRefFrom } from 'xstate'
import type { BenchEvent, CreateStore } from '../../kit/tech.ts'
import { boardMachine, featureMachine } from './machines.ts'
import type { FeatureEvent } from './machines.ts'
import { createDerivedSelectors } from './selectors.ts'
import type { DerivedSelectors } from './selectors.ts'

export type BoardActor = ActorRefFrom<typeof boardMachine>
export type FeatureActor = ActorRefFrom<typeof featureMachine>

export type XstateHandles = {
  readonly board: BoardActor
  readonly features: readonly FeatureActor[]
  readonly derived: DerivedSelectors
}

export function featureActorOf(actors: readonly FeatureActor[], id: number): FeatureActor {
  const actor = actors[id]
  if (actor === undefined) throw new RangeError(`there is no feature ${id}`)
  return actor
}

function isFeatureEvent(event: BenchEvent): event is FeatureEvent {
  return (
    event.type === 'featureCounter' || event.type === 'requestStart' || event.type === 'requestDone'
  )
}

export const createXstateStore: CreateStore<XstateHandles> = ({
  state,
  sideEffects,
  derive,
  runSideEffect,
}) => {
  const { features, ...boardContext } = state
  const board = createActor(boardMachine, { input: boardContext }).start()
  const featureActors = features.map((feature) =>
    createActor(featureMachine, { input: feature }).start(),
  )
  const sideEffectSubscriptions = sideEffects.map((sideEffect) =>
    featureActorOf(featureActors, sideEffect.featureId).on('dataReady', () =>
      runSideEffect(sideEffect),
    ),
  )

  function dispatch(event: BenchEvent) {
    if (isFeatureEvent(event)) featureActorOf(featureActors, event.id).send(event)
    else board.send(event)
  }

  function dispose() {
    for (const subscription of sideEffectSubscriptions) subscription.unsubscribe()
    for (const actor of featureActors) actor.stop()
    board.stop()
  }

  return {
    dispatch,
    handles: { board, features: featureActors, derived: createDerivedSelectors(derive) },
    dispose,
  }
}
