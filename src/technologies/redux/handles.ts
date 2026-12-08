import { createHandlesContext } from '../../kit/tech.ts'
import type { ReduxHandles } from './store.ts'

export const { Provider: HandlesProvider, useHandles } =
  createHandlesContext<ReduxHandles>('ReduxHandles')
