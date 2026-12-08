import { expect, it } from 'vitest'
import { keyboardStep, largeKeyboardStep, sliderSteps, steppedByKey } from './severityScale.ts'

const anchorSteps = [200, 400, 600, 800, 900]

it('moves by a coarse step with the arrow keys and stays on the track', () => {
  expect(steppedByKey(500, 'ArrowRight', false, anchorSteps)).toBe(500 + keyboardStep)
  expect(steppedByKey(500, 'ArrowDown', false, anchorSteps)).toBe(500 - keyboardStep)
  expect(steppedByKey(sliderSteps - 5, 'ArrowUp', false, anchorSteps)).toBe(sliderSteps)
  expect(steppedByKey(5, 'ArrowLeft', false, anchorSteps)).toBe(0)
})

it('jumps to the next anchor with Shift', () => {
  expect(steppedByKey(500, 'ArrowRight', true, anchorSteps)).toBe(600)
  expect(steppedByKey(600, 'ArrowRight', true, anchorSteps)).toBe(800)
  expect(steppedByKey(500, 'ArrowLeft', true, anchorSteps)).toBe(400)
  expect(steppedByKey(950, 'ArrowRight', true, anchorSteps)).toBe(sliderSteps)
  expect(steppedByKey(100, 'ArrowLeft', true, anchorSteps)).toBe(0)
  expect(steppedByKey(500, 'ArrowRight', true, [])).toBe(500 + largeKeyboardStep)
})

it('leaves other keys to the browser', () => {
  expect(steppedByKey(500, 'Home', false, anchorSteps)).toBeNull()
  expect(steppedByKey(500, 'PageUp', true, anchorSteps)).toBeNull()
})
