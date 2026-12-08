import { describe, expect, it } from 'vitest'
import { pickActiveSection } from './activeSection.ts'

const tops = [
  { id: 'first', top: -900 },
  { id: 'second', top: 120 },
  { id: 'third', top: 700 },
]

describe('pickActiveSection', () => {
  it('picks the last section whose top passed the reading line', () => {
    expect(pickActiveSection(tops, { readingLine: 200, isAtBottom: false })).toBe('second')
    expect(pickActiveSection(tops, { readingLine: 100, isAtBottom: false })).toBe('first')
  })

  it('keeps the first section active above every top', () => {
    const below = tops.map((top) => ({ ...top, top: top.top + 2000 }))
    expect(pickActiveSection(below, { readingLine: 200, isAtBottom: false })).toBe('first')
  })

  it('marks the last section once the page is scrolled to the end', () => {
    expect(pickActiveSection(tops, { readingLine: 200, isAtBottom: true })).toBe('third')
  })

  it('has nothing to mark without sections', () => {
    expect(pickActiveSection([], { readingLine: 200, isAtBottom: false })).toBeNull()
  })
})
