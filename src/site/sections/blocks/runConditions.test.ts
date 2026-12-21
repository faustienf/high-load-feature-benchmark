import { describe, expect, it } from 'vitest'
import { scalesOf } from '../../../analysis/scales.ts'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { buildPalette } from '../../palette/palette.ts'
import type { DetailsColumn, ScaleColumns } from './scaleDetails.ts'
import { detailsByScale, detailsColumnsAt } from './scaleDetails.ts'
import { conditionsAcrossScales, conditionsText } from './runConditions.ts'

const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
const scales = scalesOf(resultsByScale)
const palette = buildPalette(technologies)
const nameOf = (technology: string) => palette.of(technology).label

const scaleOneLoad = '150 features, 6,500 hidden subscriptions and 70 side effects around the board'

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

function withApp(column: DetailsColumn, app: Partial<DetailsColumn['summary']['app']>) {
  return { ...column, summary: { ...column.summary, app: { ...column.summary.app, ...app } } }
}

function changedWhere(
  byScale: readonly ScaleColumns[],
  isChanged: (scale: number, technology: string) => boolean,
  change: (column: DetailsColumn) => DetailsColumn,
): ScaleColumns[] {
  return byScale.map(({ scale, columns }) => ({
    scale,
    columns: columns.map((column) =>
      isChanged(scale, column.technology) ? change(column) : column,
    ),
  }))
}

const threeLibraries = detailsByScale(resultsByScale, scales, ['reatom', 'jotai', 'zustand'])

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
      withEnvironment(reatom, { isHighlighting: true, wasHidden: true }).summary,
    )
    expect(text).toContain('render highlighting on')
    expect(text).toContain('the tab was hidden')
  })
})

describe('conditionsAcrossScales', () => {
  it('folds identical conditions at one scale into one sentence', () => {
    const shown = [{ scale: 2, columns: detailsColumnsAt(resultsByScale, 2, technologies) }]
    expect(conditionsAcrossScales(shown, nameOf, scales)).toEqual([
      '300 features, 13,000 hidden subscriptions and 140 side effects around the board, in a React production build.',
    ])
  })

  it('splits libraries whose runs differ at one scale', () => {
    const columns = detailsColumnsAt(resultsByScale, 1, ['reatom', 'jotai', 'zustand'])
    const changed = columns.map((column) =>
      column.technology === 'jotai' ? withEnvironment(column, { isHighlighting: true }) : column,
    )
    expect(conditionsAcrossScales([{ scale: 1, columns: changed }], nameOf, scales)).toEqual([
      `At scale 1 Reatom and Zustand ran with ${scaleOneLoad}, in a React production build.`,
      `At scale 1 Jotai ran with ${scaleOneLoad}, in a React production build; render highlighting on, which adds work.`,
    ])
  })

  it('gives the build and what each app scale adds across every scale', () => {
    expect(
      conditionsAcrossScales(detailsByScale(resultsByScale, scales, technologies), nameOf, scales),
    ).toEqual(['React production build.', `Each app scale adds ${scaleOneLoad}.`])
  })

  it('gives what each further scale adds when the first scale shown is not scale 1', () => {
    const fromScaleTwo = detailsByScale(resultsByScale, scales, technologies).filter(
      ({ scale }) => scale >= 2,
    )
    expect(conditionsAcrossScales(fromScaleTwo, nameOf, scales)).toEqual([
      'React production build.',
      'Scale 2 puts 300 features, 13,000 hidden subscriptions and 140 side effects around the board; each further scale adds 150, 6,500 and 70, up to 600, 26,000 and 280 at scale 4.',
    ])
  })

  it('names the only library shown after the build', () => {
    expect(
      conditionsAcrossScales(detailsByScale(resultsByScale, scales, ['reatom']), nameOf, scales),
    ).toEqual(['React production build for Reatom.', `Each app scale adds ${scaleOneLoad}.`])
  })

  it('names the libraries of each build when the builds differ', () => {
    const shown = changedWhere(
      threeLibraries,
      (scale, technology) => scale === 2 && technology === 'jotai',
      (column) => withEnvironment(column, { buildMode: 'development' }),
    )
    expect(conditionsAcrossScales(shown, nameOf, scales)).toEqual([
      'Reatom, Jotai and Zustand ran in a React production build at some scale.',
      'Jotai ran in a React development build at some scale.',
      `Each app scale adds ${scaleOneLoad}.`,
    ])
  })

  it('gives the app of each scale and names the libraries that ran another app', () => {
    const shown = changedWhere(
      threeLibraries,
      (scale, technology) => scale === 3 && technology === 'zustand',
      (column) => withApp(column, { features: 300, subscriptions: 13000, sideEffects: 140 }),
    )
    expect(conditionsAcrossScales(shown, nameOf, scales)).toEqual([
      'React production build.',
      `Scale 1 puts ${scaleOneLoad}; scale 2, 300, 13,000 and 140; scale 4, 600, 26,000 and 280.`,
      'At scale 3 Reatom and Jotai ran with 450 features, 19,500 hidden subscriptions and 210 side effects around the board.',
      'At scale 3 Zustand ran with 300 features, 13,000 hidden subscriptions and 140 side effects around the board.',
    ])
  })

  it('says which libraries and scales each environment note covers', () => {
    const highlighted = changedWhere(
      threeLibraries,
      () => true,
      (column) => withEnvironment(column, { isHighlighting: true }),
    )
    const shown = changedWhere(
      highlighted,
      (scale, technology) => (scale === 2 || scale === 3) && technology === 'jotai',
      (column) => withEnvironment(column, { wasHidden: true }),
    )
    expect(conditionsAcrossScales(shown, nameOf, scales)).toEqual([
      'React production build.',
      `Each app scale adds ${scaleOneLoad}.`,
      'Render highlighting on, which adds work: every run.',
      'The tab was hidden, so the run does not count: Jotai at scales 2 and 3.',
    ])
  })
})
