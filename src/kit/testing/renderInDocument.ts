import { act } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

export type MountedTree = {
  container: HTMLElement
  update(next: ReactNode): void
  unmount(): void
}

export function renderInDocument(tree: ReactNode): MountedTree {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => root.render(tree))
  return {
    container,
    update: (next) => act(() => root.render(next)),
    unmount() {
      act(() => root.unmount())
      container.remove()
    },
  }
}
