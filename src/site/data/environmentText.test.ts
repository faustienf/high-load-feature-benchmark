import { describe, expect, it } from 'vitest'
import { browserShortText, machineShortText } from './environmentText.ts'

const environment = {
  browser: 'Chrome 158.0.8127.108',
  os: 'macOS 26.7.1',
  machine: 'MacBook Pro, Apple M1 Pro, 10 cores, 32 GB',
}

describe('environment text', () => {
  it('keeps the browser name and its major version', () => {
    expect(browserShortText(environment)).toBe('Chrome 158')
    expect(browserShortText({ ...environment, browser: 'Safari' })).toBe('Safari')
  })

  it('keeps the device and the chip of the machine', () => {
    expect(machineShortText(environment)).toBe('MacBook Pro, Apple M1 Pro')
    expect(machineShortText({ ...environment, machine: 'Desktop' })).toBe('Desktop')
  })
})
