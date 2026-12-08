import { describe, expect, it } from 'vitest'
import { buildPalette } from '../palette/palette.ts'
import { chartColumns } from './chartColumns.ts'
import type { ValueAxis } from './chartTypes.ts'
import {
  highestText,
  nameParts,
  offScaleAction,
  offScaleSentence,
  offScaleWording,
} from './offScaleNote.ts'
import type { FittedRange } from './outlierRange.ts'

const palette = buildPalette(['redux', 'tanstack-query', 'zustand'])

const labels = palette.styles.map((style) => style.label)

describe('off-scale note', () => {
  it('names one outlier and how high it goes', () => {
    const wording = offScaleWording(1, '21.7 s', false)
    expect(offScaleSentence(['Redux Toolkit'], wording)).toBe(
      'Redux Toolkit is above this range, up to 21.7 s',
    )
    expect(wording.lead).toBe(' is above')
  })

  it('lists several outliers and says so in Show all', () => {
    expect(offScaleSentence(labels.slice(0, 2), offScaleWording(2, '27 s', false))).toBe(
      'Redux Toolkit and TanStack Query are above this range, up to 27 s',
    )
    expect(offScaleSentence(labels.slice(0, 1), offScaleWording(1, '27 s', true))).toBe(
      'Redux Toolkit is far above the rest',
    )
  })

  it('keeps each name next to its own style', () => {
    const parts = nameParts(palette.styles)
    expect(parts.map((part) => part.text).join('')).toBe(
      'Redux Toolkit, TanStack Query and Zustand',
    )
    expect(parts.flatMap((part) => (part.style === null ? [] : [part.style.technology]))).toEqual([
      'redux',
      'tanstack-query',
      'zustand',
    ])
  })

  it('prints the highest value the way the readout prints it at that point, with the count noun', () => {
    const exact = (median: number) => ({ median, min: median, max: median })
    const points = [{ points: [exact(12), exact(21_729)] }, { points: [exact(5), exact(7)] }]
    const fitted = (highest: number): FittedRange => ({
      range: { min: 0, max: 1, ticks: [] },
      outliers: [],
      highest,
      highestIndex: 1,
    })
    const latency: ValueAxis = { kind: 'log', unit: 'ms', minRange: 100 }
    const latencyColumns = chartColumns(points, 'ms', 2)
    const latencyAt = (index: number, value: number) => latencyColumns(index).value(value)
    expect(highestText(fitted(21_729), latency, latencyAt)).toBe('21,729 ms')
    const behind: ValueAxis = { kind: 'linear', unit: 'count', minRange: 10, countNoun: 'events' }
    const counts = [{ points: [exact(0), exact(14_138)] }, { points: [exact(0), exact(3)] }]
    const countColumns = chartColumns(counts, 'count', 2)
    const countAt = (index: number, value: number) => countColumns(index).value(value)
    expect(highestText(fitted(14_138), behind, countAt)).toBe('14,138 events')
  })

  it('offers the other view', () => {
    expect([offScaleAction(false), offScaleAction(true)]).toEqual(['Show all', 'Fit the rest'])
  })
})
