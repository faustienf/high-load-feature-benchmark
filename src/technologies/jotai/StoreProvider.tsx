import { Provider } from 'jotai'
import type { HandlesProviderProps } from '../../kit/tech.ts'
import { HandlesProvider } from './handles.ts'
import type { JotaiHandles } from './store.ts'

export function StoreProvider({ handles, children }: HandlesProviderProps<JotaiHandles>) {
  return (
    <HandlesProvider handles={handles}>
      <Provider store={handles.store}>{children}</Provider>
    </HandlesProvider>
  )
}
