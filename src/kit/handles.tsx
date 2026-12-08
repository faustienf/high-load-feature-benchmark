import { createContext, useContext } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { NoHandlesProvider } from './NoHandlesProvider.tsx'

export type HandlesProviderProps<Handles> = { handles: Handles; children: ReactNode }

export function provideHandles<Handles>(
  Provider: ComponentType<HandlesProviderProps<Handles>> | undefined,
  handles: Handles,
  children: ReactNode,
): ReactNode {
  const HandlesProvider = Provider ?? NoHandlesProvider
  return <HandlesProvider handles={handles}>{children}</HandlesProvider>
}

export function createHandlesContext<Handles>(name: string): {
  Provider: ComponentType<HandlesProviderProps<Handles>>
  useHandles(): Handles
} {
  const notProvided = Symbol(name)
  const HandlesContext = createContext<Handles | typeof notProvided>(notProvided)
  HandlesContext.displayName = name

  function Provider({ handles, children }: HandlesProviderProps<Handles>) {
    return <HandlesContext.Provider value={handles}>{children}</HandlesContext.Provider>
  }

  function useHandles(): Handles {
    const handles = useContext(HandlesContext)
    if (handles === notProvided) throw new Error(`${name} is read outside its provider`)
    return handles
  }

  return { Provider, useHandles }
}
