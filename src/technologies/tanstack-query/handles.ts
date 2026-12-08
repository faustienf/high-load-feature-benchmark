import { createHandlesContext } from '../../kit/tech.ts'
import type { TanstackQueryHandles } from './store.ts'

export const { Provider: HandlesProvider, useHandles } =
  createHandlesContext<TanstackQueryHandles>('TanstackQueryHandles')
