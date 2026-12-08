import { expect, test } from 'vitest'
import { createCpuState, effectiveCpu, readCpuParam } from './cpuSlowdown.ts'
import { fakeUrl } from './testing.ts'

test('reads the slowdown from the link and defaults to no slowdown', () => {
  expect(readCpuParam('?cpu=4')).toBe(4)
  expect(readCpuParam('')).toBe(1)
  expect(readCpuParam('?cpu=fast')).toBe(1)
  expect(readCpuParam('?cpu=-2')).toBe(1)
})

test('falls back to a slowdown the pass has', () => {
  expect(effectiveCpu(4, [1, 4])).toBe(4)
  expect(effectiveCpu(6, [1, 4])).toBe(1)
  expect(effectiveCpu(1, [4])).toBe(4)
})

test('writes the parameter only for a slowdown', () => {
  const url = fakeUrl('?tech=jotai')
  const state = createCpuState(url)
  state.choose(4)
  expect(url.search).toBe('?tech=jotai&cpu=4')
  expect(state.getSnapshot()).toBe(4)
  state.choose(1)
  expect(url.search).toBe('?tech=jotai')
})
