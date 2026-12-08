import { Provider } from 'react-redux'
import type { HandlesProviderProps } from '../../kit/tech.ts'
import { HandlesProvider } from './handles.ts'
import type { ReduxHandles } from './store.ts'

export function StoreProvider({ handles, children }: HandlesProviderProps<ReduxHandles>) {
  return (
    <HandlesProvider handles={handles}>
      <Provider store={handles.store}>{children}</Provider>
    </HandlesProvider>
  )
}
