import { Fragment, useSyncExternalStore } from 'react'
import type { HandlesProviderProps } from '../../../../src/kit/tech.ts'
import { HandlesProvider } from './handles.ts'
import type { SnapshotStore } from './store.ts'

export function RemountingProvider({ handles, children }: HandlesProviderProps<SnapshotStore>) {
  const isLeaderboardOpen = useSyncExternalStore(
    handles.subscribe,
    () => handles.read().state.isLeaderboardOpen,
  )
  return (
    <HandlesProvider handles={handles}>
      <Fragment key={String(isLeaderboardOpen)}>{children}</Fragment>
    </HandlesProvider>
  )
}
