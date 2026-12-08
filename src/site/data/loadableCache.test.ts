import { expect, test } from 'vitest'
import { createLoadableCache } from './loadableCache.ts'

function byItself(key: string) {
  return key
}

test('loads a key once and tells subscribers when it settles', async () => {
  const requested: string[] = []
  const cache = createLoadableCache(byItself, async (key) => {
    requested.push(key)
    return key.toUpperCase()
  })
  let notified = 0
  cache.subscribe(() => {
    notified += 1
  })
  expect(cache.read('a')).toEqual({ status: 'loading' })
  expect(cache.read('a')).toBe(cache.read('a'))
  await Promise.resolve()
  expect(cache.read('a')).toEqual({ status: 'ready', value: 'A' })
  expect(requested).toEqual(['a'])
  expect(notified).toBe(1)
})

test('keeps a failure until it is retried', async () => {
  let attempts = 0
  const cache = createLoadableCache(byItself, async () => {
    attempts += 1
    if (attempts === 1) throw new Error('offline')
    return 'ok'
  })
  cache.read('a')
  await Promise.resolve()
  expect(cache.read('a')).toEqual({ status: 'error', message: 'offline' })
  cache.retry('a')
  cache.read('a')
  await Promise.resolve()
  expect(cache.read('a')).toEqual({ status: 'ready', value: 'ok' })
})

test('peeks at a key without loading it', async () => {
  const requested: string[] = []
  const cache = createLoadableCache(byItself, async (key) => {
    requested.push(key)
    return key
  })
  expect(cache.peek('a')).toBeNull()
  expect(requested).toEqual([])
  cache.read('a')
  await Promise.resolve()
  expect(cache.peek('a')).toBe(cache.read('a'))
})

test('reads several keys as one loadable that keeps its identity until a part changes', async () => {
  const cache = createLoadableCache(byItself, async (key) => key.toUpperCase())
  const loading = cache.readAll(['a', 'b'])
  expect(loading).toEqual({ status: 'loading' })
  await Promise.resolve()
  const ready = cache.readAll(['a', 'b'])
  expect(ready).toEqual({ status: 'ready', value: ['A', 'B'] })
  expect(cache.readAll(['a', 'b'])).toBe(ready)
  expect(cache.readAll(['b', 'a'])).toEqual({ status: 'ready', value: ['B', 'A'] })
})

test('reports the first failure of several keys and recovers after a retry', async () => {
  let isOffline = true
  const cache = createLoadableCache(byItself, async (key) => {
    if (key === 'b' && isOffline) throw new Error('b is offline')
    return key
  })
  cache.readAll(['a', 'b'])
  await Promise.resolve()
  expect(cache.readAll(['a', 'b'])).toEqual({ status: 'error', message: 'b is offline' })
  isOffline = false
  cache.retry('b')
  cache.readAll(['a', 'b'])
  await Promise.resolve()
  expect(cache.readAll(['a', 'b'])).toEqual({ status: 'ready', value: ['a', 'b'] })
})
