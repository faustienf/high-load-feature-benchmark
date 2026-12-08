import { describe, expect, it } from 'vitest'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import type { DetailsColumn } from './internalsData.ts'
import { detailsColumnsAt } from './internalsData.ts'
import { conditionsGroups, conditionsText } from './runConditions.ts'

const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })

function withEnvironment(
  column: DetailsColumn,
  environment: Partial<DetailsColumn['summary']['environment']>,
): DetailsColumn {
  return {
    ...column,
    summary: {
      ...column.summary,
      environment: { ...column.summary.environment, ...environment },
    },
  }
}

describe('conditionsText', () => {
  it('describes the app around the board and the build', () => {
    const [reatom] = detailsColumnsAt(resultsByScale, 1, ['reatom'])
    expect(reatom === undefined ? null : conditionsText(reatom.summary)).toBe(
      '150 features, 6,500 hidden subscriptions and 70 side effects around the board, in a React production build',
    )
  })

  it('adds what makes a run less trustworthy', () => {
    const [reatom] = detailsColumnsAt(resultsByScale, 1, ['reatom'])
    if (reatom === undefined) throw new Error('no reatom column')
    const text = conditionsText(
      withEnvironment(reatom, { isGcExposed: false, isHighlighting: true, wasHidden: true })
        .summary,
    )
    expect(text).toContain('no window.gc')
    expect(text).toContain('render highlighting on')
    expect(text).toContain('the tab was hidden')
  })
})

describe('conditionsGroups', () => {
  it('folds identical conditions into one group', () => {
    const groups = conditionsGroups(detailsColumnsAt(resultsByScale, 2, technologies))
    expect(groups).toHaveLength(1)
    expect(groups[0]?.technologies).toEqual(technologies)
  })

  it('splits libraries whose runs differ', () => {
    const columns = detailsColumnsAt(resultsByScale, 1, ['reatom', 'jotai', 'zustand'])
    const changed = columns.map((column) =>
      column.technology === 'jotai'
        ? withEnvironment(column, { isPreciseMemoryInfo: false })
        : column,
    )
    expect(conditionsGroups(changed).map((group) => group.technologies)).toEqual([
      ['reatom', 'zustand'],
      ['jotai'],
    ])
  })
})
