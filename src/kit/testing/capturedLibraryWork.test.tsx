// @vitest-environment happy-dom
import { act, useEffect, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { captureLibraryWork, mostCapturedRunsBetweenEvents } from './capturedLibraryWork.ts'
import type { ActRunner } from './capturedLibraryWork.ts'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

const untimed = { capture: (callback: () => void) => callback }

const runInAct: ActRunner = (work) => {
  act(work)
  return true
}

function createStepStore() {
  const listeners = new Set<() => void>()
  let step = 0
  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read: () => step,
    write(next: number) {
      step = next
      for (const listener of listeners) listener()
    },
  }
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('captured library work', () => {
  it('runs the work that React captures while act() flushes a captured callback', () => {
    const work = captureLibraryWork(untimed)
    const store = createStepStore()
    const runs: string[] = []
    function Follower() {
      const step = useSyncExternalStore(store.subscribe, store.read)
      useEffect(() => {
        if (step === 1) work.deferred.capture(() => runs.push('captured by the effect'))
      }, [step])
      return null
    }
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => root.render(<Follower />))
    work.deferred.capture(() => store.write(1))
    work.runUntilSettled(runInAct)
    expect(runs).toEqual(['captured by the effect'])
    act(() => root.unmount())
  })

  it('runs each callback once, even when the library timer calls it later', () => {
    const work = captureLibraryWork(untimed)
    let runs = 0
    const scheduled = work.deferred.capture(() => {
      runs += 1
    })
    work.runUntilSettled(runInAct)
    scheduled()
    expect(runs).toBe(1)
  })

  it('stops work that keeps capturing more work at the guard, across act() passes', () => {
    const work = captureLibraryWork(untimed)
    const errors: unknown[] = []
    let passes = 0
    function recapture() {
      work.deferred.capture(recapture)
    }
    recapture()
    work.runUntilSettled((pass) => {
      passes += 1
      try {
        pass()
        return true
      } catch (error) {
        errors.push(error)
        return false
      }
    })
    expect(passes).toBe(1)
    expect(String(errors[0])).toContain(`${mostCapturedRunsBetweenEvents} times without settling`)
  })

  it('drops the work still pending when the tree unmounts', () => {
    const work = captureLibraryWork(untimed)
    let runs = 0
    const scheduled = work.deferred.capture(() => {
      runs += 1
    })
    work.close()
    work.deferred.capture(() => {
      runs += 1
    })
    work.runUntilSettled(runInAct)
    scheduled()
    expect(runs).toBe(0)
  })
})
