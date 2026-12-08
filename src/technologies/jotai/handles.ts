import { createHandlesContext } from '../../kit/tech.ts'
import type { JotaiHandles } from './store.ts'

export const { Provider: HandlesProvider, useHandles } =
  createHandlesContext<JotaiHandles>('JotaiAtoms')
