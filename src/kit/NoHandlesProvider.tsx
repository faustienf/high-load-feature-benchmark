import type { HandlesProviderProps } from './handles.tsx'

export function NoHandlesProvider<Handles>({ children }: HandlesProviderProps<Handles>) {
  return <>{children}</>
}
