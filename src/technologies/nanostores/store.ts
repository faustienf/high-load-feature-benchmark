import type { CreateStore } from '../../kit/tech.ts'
import { createDerivedStores } from './derived.ts'
import type { DerivedStores } from './derived.ts'
import { applyEvent } from './events.ts'
import { createBoardStores, createFeatureStores, storesAt } from './stores.ts'
import type { BoardStores, FeatureStores } from './stores.ts'

export type NanostoresHandles = {
  readonly board: BoardStores
  readonly derived: DerivedStores
  readonly features: readonly FeatureStores[]
}

export const createNanostoresStore: CreateStore<NanostoresHandles> = ({
  state,
  sideEffects,
  derive,
  runSideEffect,
}) => {
  const board = createBoardStores(state)
  const features = state.features.map((feature) => createFeatureStores(feature))
  const unbinds = sideEffects.map((sideEffect) =>
    storesAt(features, sideEffect.featureId).data.listen(() => runSideEffect(sideEffect)),
  )
  return {
    dispatch: (event) => applyEvent(board, features, event),
    handles: { board, derived: createDerivedStores(board, derive), features },
    dispose: () => {
      for (const unbind of unbinds) unbind()
    },
  }
}
