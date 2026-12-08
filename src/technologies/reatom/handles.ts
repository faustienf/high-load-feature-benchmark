import { createHandlesContext } from '../../kit/tech.ts'
import type { BoardHandles } from './store.ts'

export const { Provider: HandlesProvider, useHandles } =
  createHandlesContext<BoardHandles>('ReatomBoard')
