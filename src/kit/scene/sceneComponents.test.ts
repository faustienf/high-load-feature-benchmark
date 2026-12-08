import { memo } from 'react'
import type { FunctionComponent } from 'react'
import { describe, expect, it } from 'vitest'
import { componentKinds } from '../../core/types.ts'
import type { ComponentWrapper } from '../tech.ts'
import { keyedKinds, sceneComponentsFor } from './sceneComponents.ts'

const memoType = Reflect.get(
  memo(() => null),
  '$$typeof',
)

function isMemo(component: unknown) {
  return (
    typeof component === 'object' &&
    component !== null &&
    Reflect.get(component, '$$typeof') === memoType
  )
}

describe('scene components', () => {
  it('has one component per tracked kind and memoizes exactly the keyed kinds', () => {
    const components = sceneComponentsFor()
    expect(Object.keys(components).sort()).toEqual([...componentKinds].sort())
    const memoized = componentKinds.filter((kind) => isMemo(components[kind]))
    expect(memoized.sort()).toEqual([...keyedKinds].sort())
  })

  it('wraps every component once per wrapper and reuses the result', () => {
    const wrapped: string[] = []
    const wrap: ComponentWrapper = <Props extends object>(component: FunctionComponent<Props>) => {
      wrapped.push(component.name)
      return component
    }
    const first = sceneComponentsFor(wrap)
    const second = sceneComponentsFor(wrap)
    expect(second).toBe(first)
    expect(wrapped).toHaveLength(componentKinds.length)
    expect(new Set(wrapped).size).toBe(componentKinds.length)
  })
})
