import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit'
import type { ListenerMiddlewareInstance, UnknownAction } from '@reduxjs/toolkit'
import type { BenchEvent, CreateStore, SideEffect } from '../../kit/tech.ts'
import { createDerivedSelectors } from './selectors.ts'
import type { DerivedSelectors } from './selectors.ts'
import { createBoardSlice, createFeaturesSlice } from './slices.ts'

type BoardSlice = ReturnType<typeof createBoardSlice>
type FeaturesSlice = ReturnType<typeof createFeaturesSlice>

function configureBoardStore(
  board: BoardSlice,
  features: FeaturesSlice,
  sideEffectListener: ListenerMiddlewareInstance,
) {
  return configureStore({
    reducer: { board: board.reducer, features: features.reducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().prepend(sideEffectListener.middleware),
    devTools: false,
  })
}

export type BoardStore = ReturnType<typeof configureBoardStore>

export type ReduxHandles = {
  readonly store: BoardStore
  readonly derived: DerivedSelectors
}

function actionFor(event: BenchEvent, board: BoardSlice, features: FeaturesSlice): UnknownAction {
  switch (event.type) {
    case 'score':
      return board.actions.scoreChanged(event)
    case 'presence':
      return board.actions.presenceChanged(event)
    case 'follow':
      return board.actions.followChanged(event)
    case 'filter':
      return board.actions.filterChanged(event.filter)
    case 'sort':
      return board.actions.sortChanged(event.sort)
    case 'select':
      return board.actions.userSelected(event.id)
    case 'leaderboard':
      return board.actions.leaderboardToggled(event.isOpen)
    case 'clock':
      return board.actions.clockTicked(event.seconds)
    case 'unread':
      return board.actions.unreadAdded(event.delta)
    case 'featureCounter':
      return features.actions.counterChanged(event)
    case 'requestStart':
      return features.actions.requestStarted(event)
    case 'requestDone':
      return features.actions.requestDone(event)
  }
}

export const createReduxStore: CreateStore<ReduxHandles> = ({
  state,
  sideEffects,
  derive,
  runSideEffect,
}) => {
  const { features: initialFeatures, ...initialBoard } = state
  const board = createBoardSlice(initialBoard)
  const features = createFeaturesSlice(initialFeatures)
  const { requestDone } = features.actions
  const sideEffectListener = createListenerMiddleware()

  function runOnRequestDone(sideEffect: SideEffect) {
    sideEffectListener.startListening({
      predicate: (action) =>
        requestDone.match(action) && action.payload.id === sideEffect.featureId,
      effect: () => runSideEffect(sideEffect),
    })
  }

  for (const sideEffect of sideEffects) runOnRequestDone(sideEffect)
  const store = configureBoardStore(board, features, sideEffectListener)

  return {
    dispatch: (event) => {
      store.dispatch(actionFor(event, board, features))
    },
    handles: { store, derived: createDerivedSelectors(derive) },
    dispose: () => sideEffectListener.clearListeners(),
  }
}
