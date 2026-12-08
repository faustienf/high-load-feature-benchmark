import { describe, expect, it } from 'vitest'
import { createSeededState } from '../core/testing/seededState.ts'
import { createViewDiff } from '../core/viewDiff.ts'
import { createMeasure } from './measure.ts'
import { createVirtualHost } from './testing/virtualHost.ts'
import { createViewValidator, describeValidationPoint } from './validateViews.ts'

const state = createSeededState(60)
const checkpoint = { kind: 'checkpoint', index: 0, atMs: 6000 } as const
const mount = { isMount: true, isWasted: false }

function renderExpectedViews() {
  const measure = createMeasure({
    host: createVirtualHost({ hiddenAtMs: null, hasHeap: false }),
    isHighlighting: false,
  })
  for (const { kind, key, view } of createViewDiff(state, 1).initialChanges) {
    measure.recordCommit(kind, key, view, mount)
  }
  return { measure, validate: createViewValidator(measure, 1) }
}

function firstCardKey() {
  const key = createViewDiff(state, 1).initialChanges.find(({ kind }) => kind === 'card')?.key
  if (key === undefined) throw new Error('the seeded state shows no card')
  return key
}

describe('view validator', () => {
  it('accepts exactly the expected views', () => {
    expect(renderExpectedViews().validate(state, checkpoint)).toEqual([])
  })

  it('reports a missing view once', () => {
    const { measure, validate } = renderExpectedViews()
    const key = firstCardKey()
    measure.forgetView('card', key)
    expect(validate(state, checkpoint)).toEqual([`at 6.0 s: card[${key}] is missing`])
  })

  it('reports an extra view once', () => {
    const { measure, validate } = renderExpectedViews()
    measure.recordCommit('leaderboardRow', '999', { id: 999 }, mount)
    expect(validate(state, { kind: 'final' })).toEqual([
      'at the end: leaderboardRow[999] is not expected',
    ])
  })

  it('reports a view mounted twice once', () => {
    const { measure, validate } = renderExpectedViews()
    const key = firstCardKey()
    const view = measure.readRendered('card').find((rendered) => rendered.key === key)?.view
    measure.recordCommit('card', key, view, mount)
    expect(validate(state, { kind: 'replay', delivered: 12 })).toEqual([
      `after 12 delivered events: card[${key}] is mounted 2 times at once`,
    ])
  })

  it('reports a wrong view once', () => {
    const { measure, validate } = renderExpectedViews()
    measure.recordCommit('badge', 'single', { unread: 99 }, { isMount: false, isWasted: false })
    const mismatches = validate(state, checkpoint)
    expect(mismatches).toHaveLength(1)
    expect(mismatches[0]).toMatch(/^at 6\.0 s: badge\[single\] shows \{"unread":99\} instead of /)
  })

  it('labels each validation point', () => {
    expect(describeValidationPoint({ kind: 'checkpoint', index: 3, atMs: 13_000 })).toBe(
      'at 13.0 s',
    )
    expect(describeValidationPoint({ kind: 'final' })).toBe('at the end')
    expect(describeValidationPoint({ kind: 'replay', delivered: 1 })).toBe(
      'after 1 delivered events',
    )
  })
})
