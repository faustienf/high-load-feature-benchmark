import { createHandlesContext } from '../../../../src/kit/tech.ts'
import type { SnapshotStore } from './store.ts'

export const { Provider: HandlesProvider, useHandles } =
  createHandlesContext<SnapshotStore>('RemountingProviderStore')
