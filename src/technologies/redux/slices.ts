import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import type { BenchEventOf, EventType, Feature, Filter, SortKey, State } from '../../kit/tech.ts'

export type BoardState = Omit<State, 'features'>

type PayloadOf<Type extends EventType> = Omit<BenchEventOf<Type>, 'type'>

export function itemWithId<Item>(items: readonly Item[], id: number): Item {
  const item = items[id]
  if (item === undefined) throw new RangeError(`there is no item with id ${id}`)
  return item
}

export function createBoardSlice(initialState: BoardState) {
  return createSlice({
    name: 'board',
    initialState,
    reducers: {
      scoreChanged(board, { payload: { id, delta } }: PayloadAction<PayloadOf<'score'>>) {
        itemWithId(board.users, id).score += delta
      },
      presenceChanged(board, { payload }: PayloadAction<PayloadOf<'presence'>>) {
        const user = itemWithId(board.users, payload.id)
        user.presence = payload.presence
        user.score = payload.score
      },
      followChanged(board, { payload: { id, isFollowed } }: PayloadAction<PayloadOf<'follow'>>) {
        const index = board.followedIds.indexOf(id)
        if (isFollowed && index === -1) board.followedIds.push(id)
        if (!isFollowed && index !== -1) board.followedIds.splice(index, 1)
      },
      filterChanged(board, { payload }: PayloadAction<Filter>) {
        board.filter = payload
      },
      sortChanged(board, { payload }: PayloadAction<SortKey>) {
        board.sort = payload
      },
      userSelected(board, { payload }: PayloadAction<number>) {
        board.selectedId = payload
      },
      leaderboardToggled(board, { payload }: PayloadAction<boolean>) {
        board.isLeaderboardOpen = payload
      },
      clockTicked(board, { payload }: PayloadAction<number>) {
        board.clockSeconds = payload
      },
      unreadAdded(board, { payload }: PayloadAction<number>) {
        board.unread += payload
      },
    },
  })
}

export function createFeaturesSlice(initialState: Feature[]) {
  return createSlice({
    name: 'features',
    initialState,
    reducers: {
      counterChanged(features, { payload }: PayloadAction<PayloadOf<'featureCounter'>>) {
        itemWithId(features, payload.id).counter += payload.delta
      },
      requestStarted(features, { payload }: PayloadAction<PayloadOf<'requestStart'>>) {
        itemWithId(features, payload.id).status = 'loading'
      },
      requestDone(features, { payload }: PayloadAction<PayloadOf<'requestDone'>>) {
        const feature = itemWithId(features, payload.id)
        feature.status = 'ready'
        feature.data = payload.data
      },
    },
  })
}
