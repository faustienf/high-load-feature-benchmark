import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { buildPalette } from '../palette/palette.ts'
import { axisRangeOf } from './axisRange.ts'
import { scaleCategories } from './categories.ts'
import type { ChartLook, ChartSeries, ValueAxis } from './chartTypes.ts'
import { DotColumns } from './DotColumns.tsx'
import { dotGridOf, groupLayoutOf } from './dotLayout.ts'
import { GroupLabels } from './GroupLabels.tsx'
import { pointedReadingOf } from './pointedReading.ts'
import type { PointedDot } from './pointedReading.ts'

const palette = buildPalette(['reatom', 'redux', 'jotai'])
const categories = scaleCategories([1, 2, 3, 4])
const size = { width: 460, height: 264 }
const percent: ValueAxis = { kind: 'linear', unit: '%', minRange: 100 }
const msLog: ValueAxis = { kind: 'log', unit: 'ms', minRange: 1 }

function flat(technology: string, medians: readonly (number | null)[]): ChartSeries {
  return {
    style: palette.of(technology),
    points: medians.map((median) =>
      median === null ? null : { median, min: median, max: median },
    ),
  }
}

type ChartInput = {
  series: readonly ChartSeries[]
  axis?: ValueAxis
  look?: ChartLook
  selectedIndex?: number
  dot?: PointedDot
}

function markupOf({ series, axis = percent, look = {}, selectedIndex = 3, dot }: ChartInput) {
  const layout = groupLayoutOf(size.width, series.length, categories.length)
  const grid = dotGridOf(size.width, size.height, layout.columns)
  const range = axisRangeOf(axis, series)
  const valueTextAt = () => (value: number) => `${value} read`
  const reading =
    dot === undefined
      ? null
      : pointedReadingOf({ dot, axis, range, rows: grid.rows, categories, series, valueTextAt })
  return renderToStaticMarkup(
    <>
      <DotColumns
        grid={grid}
        layout={layout}
        axis={axis}
        range={range}
        look={look}
        categories={categories}
        series={series}
        selectedIndex={selectedIndex}
        reading={reading}
      />
      <GroupLabels
        grid={grid}
        layout={layout}
        series={series}
        selectedIndex={selectedIndex}
        valueText={valueTextAt()}
      />
    </>,
  )
}

type Mark = { left: number; top: number; stroke: string | undefined; dotSize: number }

function attributeOf(tag: string, name: string) {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]
}

function marksOf(markup: string, technology: string): Mark[] {
  const group = new RegExp(`<g data-tech="${technology}">(.*?)</g>`).exec(markup)?.[1]
  if (group === undefined) throw new Error(`the chart has no group of ${technology}`)
  return (group.match(/<path [^>]*>/g) ?? []).map((tag) => {
    const [, left, top] = /^M([\d.]+) [\d.]+V([\d.]+)/.exec(attributeOf(tag, 'd') ?? '') ?? []
    return {
      left: Number(left),
      top: Number(top),
      stroke: attributeOf(tag, 'stroke'),
      dotSize: Number(attributeOf(tag, 'stroke-width')),
    }
  })
}

function axisLabelsOf(markup: string) {
  const plot = markup.slice(markup.indexOf('</svg>'), markup.indexOf('border-t'))
  return Array.from(plot.matchAll(/<span [^>]*>([^<]+)<\/span>/g), (match) => match[1])
}

function groupValuesOf(markup: string) {
  return Array.from(markup.matchAll(/<p class="font-bold[^>]*>([^<]*)<\/p>/g), (match) => match[1])
}

describe('picked scale', () => {
  it.each([0, 1, 2, 3])('has the library color at scale index %i and nowhere else', (picked) => {
    const markup = markupOf({ series: [flat('reatom', [20, 40, 60, 80])], selectedIndex: picked })
    const strokes = marksOf(markup, 'reatom').map(({ stroke }) => stroke)
    const { color } = palette.of('reatom')
    expect(strokes).toHaveLength(categories.length)
    expect(strokes.map((stroke) => stroke === color)).toEqual(
      categories.map((_, index) => index === picked),
    )
  })

  it('prints the value of the picked scale under every group', () => {
    const series = [flat('reatom', [1, 2, 3, 4]), flat('redux', [5, 6, 7, 8])]
    expect(groupValuesOf(markupOf({ series, selectedIndex: 1 }))).toEqual(['2 read', '6 read'])
  })
})

describe('readings', () => {
  it('draws nothing for a missing reading and prints a dash', () => {
    const markup = markupOf({ series: [flat('reatom', [20, 40, 60, null])] })
    expect(marksOf(markup, 'reatom')).toHaveLength(3)
    expect(groupValuesOf(markup)).toEqual(['–'])
  })

  it('marks zero with small dots at the bottom, in the library color, and prints the value', () => {
    const markup = markupOf({ series: [flat('reatom', [1, 1, 1, 0])] })
    const [lowest, , , zero] = marksOf(markup, 'reatom')
    expect(zero?.top).toBe(lowest?.top)
    expect(zero?.dotSize).toBeGreaterThan(0)
    expect(zero?.dotSize).toBeLessThan((lowest?.dotSize ?? 0) * 0.75)
    expect(zero?.stroke).toBe(palette.of('reatom').color)
    expect(groupValuesOf(markup)).toEqual(['0 read'])
  })

  it('keeps a zero of another scale off the gradient that starts at the field', () => {
    const zero = marksOf(markupOf({ series: [flat('reatom', [0, 40, 60, 80])] }), 'reatom')[0]
    expect(zero?.stroke).toBe('var(--color-ink-muted)')
  })

  it('goes on in rings to the highest run', () => {
    const { color } = palette.of('reatom')
    const series: ChartSeries[] = [
      { style: palette.of('reatom'), points: [null, null, null, { median: 40, min: 20, max: 80 }] },
    ]
    const [median, ring, hole] = marksOf(markupOf({ series }), 'reatom')
    expect(median?.stroke).toBe(color)
    expect(ring?.stroke).toBe(color)
    expect(ring?.top).toBeLessThan(median?.top ?? 0)
    expect(hole?.top).toBe(ring?.top)
    expect(hole?.dotSize).toBeLessThan(ring?.dotSize ?? 0)
  })

  it('keeps every library of a chart with a far outlier, the outlier below the top edge', () => {
    const series = [
      flat('reatom', [5, 6, 7, 8]),
      flat('jotai', [6, 7, 8, 9]),
      flat('redux', [900, 5000, 14_000, 21_729]),
    ]
    const markup = markupOf({ series, axis: msLog })
    const tops = ['reatom', 'jotai', 'redux'].map((id) => marksOf(markup, id).map(({ top }) => top))
    expect(tops.map((each) => each.length)).toEqual([4, 4, 4])
    expect(Math.min(...tops.flat())).toBeGreaterThanOrEqual(0)
    expect(tops[2]?.[3]).toBeLessThan(size.height * 0.1)
    expect(tops[2]?.[3]).toBeLessThan(tops[2]?.[0] ?? 0)
    expect(tops[0]?.[3]).toBeLessThan(tops[0]?.[0] ?? 0)
    expect(axisLabelsOf(markup)).toEqual(['10 ms', '100 ms', '1 s', '10 s'])
  })
})

describe('group labels', () => {
  function valueStartOf(series: readonly ChartSeries[], selectedIndex: number) {
    const markup = markupOf({ series, selectedIndex })
    return /<p class="font-bold[^>]*style="margin-left:([^"]*)"/.exec(markup)?.[1]
  }

  it('sets the value under the picked column when a group is wide', () => {
    const series = [flat('reatom', [20, 40, 60, 80])]
    const starts = [0, 1, 2, 3].map((index) => valueStartOf(series, index))
    expect(new Set(starts).size).toBe(4)
  })

  it('keeps the value at the start of a narrow group', () => {
    const series = Array.from({ length: 7 }, () => flat('reatom', [20, 40, 60, 80]))
    expect(valueStartOf(series, 3)).toBeUndefined()
  })
})

describe('axis labels', () => {
  const series = [flat('reatom', [20, 40, 60, 80])]

  it('prints every tick of a chart without marked lines', () => {
    expect(axisLabelsOf(markupOf({ series }))).toEqual(['0%', '50%', '100%'])
  })

  it('leaves the lowest tick to the axis line under the plot', () => {
    expect(markupOf({ series }).match(/<line /g)).toHaveLength(2)
  })

  it('leaves out a tick that would meet the label of a headroom line', () => {
    const lines = [
      { value: 33, label: '33% ×3' },
      { value: 52, label: '52% ×2' },
    ]
    expect(
      axisLabelsOf(markupOf({ series, look: { limitLines: { lines, summary: '' } } })),
    ).toEqual(['0%', '100%', '33% ×3', '52% ×2'])
  })

  it('leaves out a headroom line above the axis', () => {
    const ratio: ValueAxis = { kind: 'linear', unit: '×', minRange: 2 }
    const lines = [{ value: 95, label: 'above' }]
    const low = [flat('reatom', [1, 1, 2, 2])]
    const look = { limitLines: { lines, summary: '' } }
    expect(axisLabelsOf(markupOf({ series: low, axis: ratio, look }))).toEqual(['×0', '×1', '×2'])
  })
})

describe('pointed dot', () => {
  const series = [flat('reatom', [20, 40, 60, 80])]
  const lowest = { group: 0, index: 1, row: 1 }

  it('draws nothing until the pointer is on the chart', () => {
    expect(markupOf({ series })).not.toContain('data-pointed-dot')
  })

  it('prints its level on the axis in place of the tick it would cover', () => {
    expect(axisLabelsOf(markupOf({ series, dot: lowest }))).toEqual(['50%', '100%', '≈3%'])
    expect(axisLabelsOf(markupOf({ series, dot: { ...lowest, row: 12 } }))).toEqual([
      '0%',
      '50%',
      '100%',
      '≈31%',
    ])
  })

  it('leaves the columns as they are', () => {
    expect(marksOf(markupOf({ series, dot: lowest }), 'reatom')).toEqual(
      marksOf(markupOf({ series }), 'reatom'),
    )
  })

  it('runs its guides under the columns and draws its dots over them', () => {
    const markup = markupOf({ series, dot: lowest })
    const order = ['data-pointed-guides', 'data-tech', 'data-pointed-dot'].map((name) =>
      markup.indexOf(name),
    )
    expect(Math.min(...order)).toBeGreaterThan(-1)
    expect(order).toEqual(order.toSorted((one, other) => one - other))
  })

  it('never catches the pointer, which would leave the reading behind when a dot goes', () => {
    const groups = markupOf({ series, dot: lowest }).match(/<g data-pointed-[^>]*>/g) ?? []
    expect(groups).toHaveLength(2)
    for (const group of groups) expect(group).toContain('pointer-events-none')
  })
})
