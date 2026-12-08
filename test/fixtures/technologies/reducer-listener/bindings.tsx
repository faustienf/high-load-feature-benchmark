import { useEffect, useReducer } from 'react'
import { createHandlesContext, defineBindings, featureBucket } from '../../../../src/kit/tech.ts'
import type { Feature } from '../../../../src/kit/tech.ts'
import { createReducerListenerStore, itemAt } from './store.ts'
import type { Snapshot, SnapshotStore } from './store.ts'

const { Provider, useHandles } = createHandlesContext<SnapshotStore>('ReducerListenerStore')

function useSnapshot<Value>(select: (snapshot: Snapshot) => Value): Value {
  const store = useHandles()
  const [selected, rerender] = useReducer(
    (last: Value) => {
      const next = select(store.read())
      return Object.is(last, next) ? last : next
    },
    store,
    (initialStore) => select(initialStore.read()),
  )
  useEffect(() => {
    const unsubscribe = store.subscribe(rerender)
    rerender()
    return unsubscribe
  }, [store])
  return selected
}

function useUser(id: number) {
  return useSnapshot((snapshot) => itemAt(snapshot.state.users, id))
}

function useFeatureField<Value>(id: number, read: (feature: Feature) => Value): Value {
  return useSnapshot((snapshot) => read(itemAt(snapshot.state.features, id)))
}

const reducerListenerBindings = defineBindings({
  createStore: createReducerListenerStore,
  Provider,
  usePresenceCounts: () => useSnapshot((snapshot) => snapshot.presenceCounts),
  useTotalScore: () => useSnapshot((snapshot) => snapshot.totalScore),
  useFollowedOnline: () => useSnapshot((snapshot) => snapshot.followedOnline),
  useVisibleStats: () => useSnapshot((snapshot) => snapshot.visibleStats),
  useUnread: () => useSnapshot((snapshot) => snapshot.state.unread),
  useClock: () => useSnapshot((snapshot) => snapshot.state.clockSeconds),
  useFilterBar: () => ({
    filter: useSnapshot((snapshot) => snapshot.state.filter),
    sort: useSnapshot((snapshot) => snapshot.state.sort),
  }),
  useVisibleIds: () => useSnapshot((snapshot) => snapshot.visibleIds),
  useCard: (id) => ({
    ...useUser(id),
    isFollowed: useSnapshot((snapshot) => snapshot.state.followedIds.includes(id)),
    isSelected: useSnapshot((snapshot) => snapshot.state.selectedId === id),
  }),
  useTopIds: () => useSnapshot((snapshot) => snapshot.topIds),
  useLeaderboardRow: (id) => ({
    name: useSnapshot((snapshot) => itemAt(snapshot.state.users, id).name),
    score: useSnapshot((snapshot) => itemAt(snapshot.state.users, id).score),
  }),
  useSelected: () => useSnapshot((snapshot) => snapshot.selectedDetails),
  useFeatureBucket: (id) => useFeatureField(id, (feature) => featureBucket(feature.counter)),
  useFeatureStatus: (id) => useFeatureField(id, (feature) => feature.status),
  useFeatureData: (id) => useFeatureField(id, (feature) => feature.data),
})

export default reducerListenerBindings
