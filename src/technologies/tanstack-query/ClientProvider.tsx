import { QueryClientProvider } from '@tanstack/react-query'
import type { HandlesProviderProps } from '../../kit/tech.ts'
import { HandlesProvider } from './handles.ts'
import type { TanstackQueryHandles } from './store.ts'

export function ClientProvider({ handles, children }: HandlesProviderProps<TanstackQueryHandles>) {
  return (
    <HandlesProvider handles={handles}>
      <QueryClientProvider client={handles.client}>{children}</QueryClientProvider>
    </HandlesProvider>
  )
}
