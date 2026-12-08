import { describe, expect, it } from 'vitest'
import {
  frameRateHzOf,
  isCpuRatioAccepted,
  machineTextOf,
  medianRatioOf,
  timerResolutionMsOf,
} from './environment.ts'
import type { MeasuredEnvironment } from './passTypes.ts'

const measured: MeasuredEnvironment = {
  browser: 'Chrome 143.0.7499.40',
  flags: [],
  os: 'macOS 15.1',
  cpuModel: 'Apple M2',
  memoryGb: 16,
  viewport: { width: 1040, height: 760 },
  devicePixelRatio: 2,
  crossOriginIsolated: true,
  timerResolutionMs: 0.005,
  isGcExposed: false,
  isPreciseMemoryInfo: false,
  rafHz: 60,
  cpuRatios: {},
}

describe('environment readings', () => {
  it('takes the timer resolution from the smallest step between readings', () => {
    expect(timerResolutionMsOf([10, 10.1, 10.1, 10.3, 10.4])).toBe(0.1)
    expect(timerResolutionMsOf([1, 1.005, 1.015, 1.02])).toBe(0.005)
    expect(timerResolutionMsOf([5, 5])).toBeNull()
  })

  it('takes the frame rate from the median frame interval', () => {
    const at60 = Array.from({ length: 61 }, (_, index) => index * (1000 / 60))
    expect(frameRateHzOf(at60)).toBe(60)
    expect(frameRateHzOf([0, 8.33, 16.67, 25, 100])).toBe(120)
    expect(frameRateHzOf([0])).toBeNull()
  })

  it('compares medians for the CPU ratio and accepts ±25% around the requested slowdown', () => {
    expect(medianRatioOf([160, 170, 400], [40, 41, 39])).toBe(4.25)
    expect(medianRatioOf([1], [])).toBeNull()
    expect(isCpuRatioAccepted(4, 3.9)).toBe(true)
    expect(isCpuRatioAccepted(4, 5)).toBe(true)
    expect(isCpuRatioAccepted(4, 5.1)).toBe(false)
    expect(isCpuRatioAccepted(4, 2.9)).toBe(false)
    expect(isCpuRatioAccepted(4, Number.NaN)).toBe(false)
  })

  it('names the machine from the legacy text or from the CPU and memory', () => {
    expect(machineTextOf({ browser: 'Chrome 1', os: 'macOS', machine: 'Laptop, M1' })).toBe(
      'Laptop, M1',
    )
    expect(machineTextOf(measured)).toBe('Apple M2, 16 GB')
    expect(machineTextOf({ ...measured, cpuModel: null })).toBe('16 GB')
    expect(machineTextOf({ ...measured, cpuModel: null, memoryGb: null })).toBe(
      'Processor and memory not readable',
    )
  })
})
