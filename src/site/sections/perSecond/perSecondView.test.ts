import { describe, expect, it } from 'vitest'
import { detailsAtScale } from '../../../analysis/detailsAtScale.ts'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { buildPalette } from '../../palette/palette.ts'
import { perSecondMetrics } from './perSecondMetrics.ts'
import { perSecondView } from './perSecondView.ts'
import type { PerSecondRun } from './perSecondView.ts'

const { scenario, resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
const palette = buildPalette(technologies)

function runsAt(scale: number, shown: readonly string[]): PerSecondRun[] {
  return detailsAtScale(resultsByScale, scale, technologies)
    .filter(({ technology }) => shown.includes(technology))
    .map(({ technology, details }) => ({ technology, samples: details.samples }))
}

function metric(id: string) {
  const found = perSecondMetrics.find((candidate) => candidate.id === id)
  if (found === undefined) throw new Error(`no metric ${id}`)
  return found
}

describe('per-second view', () => {
  it('shows the 30 scheduled seconds with the score rate of each second', () => {
    const view = perSecondView(runsAt(2, ['reatom', 'jotai']), scenario, palette)
    expect(view.categories).toHaveLength(30)
    expect(view.categories[11]?.label).toBe('12 s · 230 events/s')
    expect(view.catchingUpFrom).toBeUndefined()
  })

  it('adds the catch-up seconds only while a run that fell behind is shown', () => {
    const view = perSecondView(runsAt(2, ['reatom', 'redux']), scenario, palette)
    expect(view.categories).toHaveLength(35)
    expect(view.categories[32]?.label).toBe('33 s · catching up')
    expect(view.catchingUpFrom).toBe(30)
    expect(view.lastScheduledIndex).toBe(29)
    const [reatom, redux] = view.seriesOf(metric('behind').read)
    expect(reatom?.points.slice(29)).toEqual([expect.any(Object), null, null, null, null, null])
    expect(redux?.points.every((point) => point !== null)).toBe(true)
  })

  it('keeps every library in its own colour and drops hidden ones', () => {
    const view = perSecondView(runsAt(1, ['zustand', 'xstate']), scenario, palette)
    const series = view.seriesOf(metric('load').read)
    expect(series.map(({ style }) => style)).toEqual([palette.of('zustand'), palette.of('xstate')])
    const [first] = series[0]?.points ?? []
    expect(first?.min).toBe(first?.max)
  })
})
