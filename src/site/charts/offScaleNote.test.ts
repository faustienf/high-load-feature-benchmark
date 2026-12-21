import { describe, expect, it } from 'vitest'
import { buildPalette } from '../palette/palette.ts'
import { nameParts, offScaleAction, offScaleSentence, offScaleWording } from './offScaleNote.ts'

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

  it('offers the other view', () => {
    expect([offScaleAction(false), offScaleAction(true)]).toEqual(['Show all', 'Fit the rest'])
  })
})
