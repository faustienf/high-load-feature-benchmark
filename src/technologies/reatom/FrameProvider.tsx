import { reatomContext } from '@reatom/react'
import type { HandlesProviderProps } from '../../kit/tech.ts'
import { HandlesProvider } from './handles.ts'
import type { BoardHandles } from './store.ts'

export function FrameProvider({ handles, children }: HandlesProviderProps<BoardHandles>) {
  return (
    <reatomContext.Provider value={handles.frame}>
      <HandlesProvider handles={handles}>{children}</HandlesProvider>
    </reatomContext.Provider>
  )
}
