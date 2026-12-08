import { createStore } from 'jotai'
import type { Store } from 'jotai'
import type { CreateStore } from '../../kit/tech.ts'
import { atomsAt, createBoardAtoms, createFeatureAtoms } from './atoms.ts'
import type { BoardAtoms, FeatureAtoms } from './atoms.ts'
import { createDerivedAtoms, createMetricFieldAtoms } from './derived.ts'
import type { DerivedAtoms, MetricFieldAtoms } from './derived.ts'
import { createDispatchAtom } from './events.ts'

export type JotaiHandles = {
  readonly store: Store
  readonly board: BoardAtoms
  readonly derived: DerivedAtoms
  readonly metricFields: MetricFieldAtoms
  readonly features: readonly FeatureAtoms[]
}

export const createJotaiStore: CreateStore<JotaiHandles> = ({
  state,
  sideEffects,
  derive,
  runSideEffect,
}) => {
  const store = createStore()
  const board = createBoardAtoms(state)
  const features = state.features.map((feature) => createFeatureAtoms(feature))
  const derived = createDerivedAtoms(board, derive)
  const dispatchAtom = createDispatchAtom(board, features)
  const unsubscribes = sideEffects.map((sideEffect) =>
    store.sub(atomsAt(features, sideEffect.featureId).data, () => runSideEffect(sideEffect)),
  )
  return {
    dispatch: (event) => store.set(dispatchAtom, event),
    handles: { store, board, derived, metricFields: createMetricFieldAtoms(derived), features },
    dispose: () => {
      for (const unsubscribe of unsubscribes) unsubscribe()
    },
  }
}
