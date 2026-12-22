import { describe, expect, test } from 'vitest'
import { technologyMetas } from '../../technologies/metas.ts'
import { buildPalette, styleSource, technologyStyle } from './palette.ts'
import type { TechnologyStyle } from './palette.ts'
import { paletteSlots } from './slots.ts'
import { contrastRatio, deficientDeltaE, deltaE, oklabLightness } from './testing/colorMath.ts'
import { heatStops } from './testing/heatStops.ts'
import { themedColor, themes } from './testing/themeTokens.ts'
import type { Theme } from './testing/themeTokens.ts'

const seriesContrastMin = 3
const textContrastMin = 4.5
const markContrastMin = 2
const markGapMin = 4.5
const accentGapMin = 10
const violetGapMin = 14
const greenPinkLightnessGapMin = 0.13
const limeAmberLightnessGapMin = 0.05

const greenStop = 0
const limeStop = 1
const amberStop = 2
const pinkStop = 4

const page = themedColor('canvas')
const chartSurface = themedColor('chart-surface')
const accent = themedColor('accent')

function slotIndexOf({ color }: TechnologyStyle) {
  return paletteSlots.findIndex((slot) => slot.color === color)
}

function heatLightness(stop: number, theme: Theme) {
  return oklabLightness(themedColor(`heat-${stop}`)[theme])
}

describe('technology slots', () => {
  test('the first seven belong to the published libraries', () => {
    expect(paletteSlots.slice(0, 7).map((slot) => slot.color)).toEqual([
      '#7746e0',
      '#9381ce',
      '#199e70',
      '#c07f00',
      '#d55181',
      '#008300',
      '#d95926',
    ])
    expect(paletteSlots).toHaveLength(10)
  })

  test.each(themes)('every slot reaches 3:1 on the %s page and chart surface', (theme) => {
    for (const { color } of paletteSlots) {
      for (const ground of [page, chartSurface]) {
        expect(contrastRatio(color, ground[theme]), color).toBeGreaterThanOrEqual(seriesContrastMin)
      }
    }
  })

  test.each(themes)('no slot passes for the %s accent', (theme) => {
    for (const slot of paletteSlots) {
      expect(deltaE(slot.color, accent[theme]), slot.color).toBeGreaterThanOrEqual(accentGapMin)
    }
  })

  test('the violets of Reatom and Redux Toolkit stay apart, for deutan and protan readers too', () => {
    const { color: reatom } = technologyStyle('reatom')
    const { color: redux } = technologyStyle('redux')
    expect(deltaE(reatom, redux)).toBeGreaterThanOrEqual(violetGapMin)
    expect(deficientDeltaE(reatom, redux)).toBeGreaterThanOrEqual(violetGapMin)
  })

  test('every slot has its own color', () => {
    const colors = paletteSlots.map(({ color }) => color.toLowerCase())
    expect(new Set(colors).size).toBe(paletteSlots.length)
  })
})

describe('technology identity', () => {
  const ids = technologyMetas.map((meta) => meta.id)

  test('every technology takes the label and slot of its meta.ts', () => {
    expect(ids.length).toBeGreaterThan(1)
    for (const meta of technologyMetas) {
      const style = technologyStyle(meta.id)
      expect(style.label, meta.id).toBe(meta.label)
      expect(slotIndexOf(style), meta.id).toBe(meta.paletteSlot)
    }
    expect(technologyStyle('redux').label).toBe('Redux Toolkit')
    expect(technologyStyle('jotai').color).toBe('#199e70')
  })

  test('gives every technology folder a slot of its own', () => {
    const slots = ids.map((id) => slotIndexOf(technologyStyle(id)))
    expect(new Set(slots).size).toBe(ids.length)
  })

  test('keeps a style whatever the pass order or the technologies beside it', () => {
    const forward = buildPalette(ids)
    const backward = buildPalette(ids.toReversed())
    for (const id of ids) {
      expect(backward.of(id), id).toEqual(forward.of(id))
      expect(buildPalette([id]).of(id), id).toEqual(forward.of(id))
    }
    expect(forward.styles.map((style) => style.technology)).toEqual(ids)
    expect(backward.styles.map((style) => style.technology)).toEqual(ids.toReversed())
  })

  test('gives a pass id without a folder a fixed slot that no folder uses', () => {
    const taken = new Set(technologyMetas.map((meta) => meta.paletteSlot))
    for (const id of ['library-without-folder', 'another-library', 'x']) {
      const style = technologyStyle(id)
      expect(style.label).toBe(id)
      expect(taken.has(slotIndexOf(style)), id).toBe(false)
      expect(styleSource(technologyMetas)(id)).toEqual(style)
    }
  })

  test('falls back to every slot only when the folders use them all', () => {
    const everySlot = paletteSlots.map((_, slot) => ({
      id: `library-${slot}`,
      label: `Library ${slot}`,
      paletteSlot: slot,
    }))
    const style = styleSource(everySlot)('library-without-folder')
    expect(slotIndexOf(style)).toBeGreaterThanOrEqual(0)
    expect(styleSource(everySlot.slice(1))('library-without-folder').color).toBe(
      paletteSlots[0]?.color,
    )
  })
})

describe('heat scale', () => {
  const heat = heatStops.map((stop) => themedColor(`heat-${stop}`))
  const onHeat = heatStops.map((stop) => themedColor(`on-heat-${stop}`))

  test.each(themes)('lime is the lightest %s stop and every stop after it is darker', (theme) => {
    const lightness = heatStops.map((stop) => heatLightness(stop, theme))
    expect(lightness.indexOf(Math.max(...lightness))).toBe(limeStop)
    for (const stop of heatStops.slice(limeStop + 1)) {
      expect(heatLightness(stop, theme), `heat-${stop}`).toBeLessThan(
        heatLightness(stop - 1, theme),
      )
    }
  })

  test.each(themes)('green and pink, lime and amber stay apart in %s lightness', (theme) => {
    expect(
      Math.abs(heatLightness(greenStop, theme) - heatLightness(pinkStop, theme)),
    ).toBeGreaterThanOrEqual(greenPinkLightnessGapMin)
    expect(
      Math.abs(heatLightness(limeStop, theme) - heatLightness(amberStop, theme)),
    ).toBeGreaterThanOrEqual(limeAmberLightnessGapMin)
  })

  test.each(themes)('the worst stop reaches 3:1 on the %s surface', (theme) => {
    const worst = heat.at(-1)
    expect(worst).toBeDefined()
    expect(contrastRatio(worst?.[theme] ?? '', chartSurface[theme])).toBeGreaterThanOrEqual(
      seriesContrastMin,
    )
  })

  test.each(themes)('text on every %s stop reaches 4.5:1', (theme) => {
    heat.forEach((color, stop) => {
      const text = onHeat[stop]
      expect(text).toBeDefined()
      expect(contrastRatio(text?.[theme] ?? '', color[theme])).toBeGreaterThanOrEqual(
        textContrastMin,
      )
    })
  })
})

describe('heat marks', () => {
  const marks = heatStops.map((stop) => themedColor(`heat-mark-${stop}`))
  const page = themedColor('canvas')

  test.each(themes)('every mark stands off the %s page', (theme) => {
    marks.forEach((color, stop) => {
      expect(contrastRatio(color[theme], page[theme]), `mark ${stop}`).toBeGreaterThanOrEqual(
        markContrastMin,
      )
    })
  })

  test.each(themes)('any two marks stay apart for deutan and protan readers in %s', (theme) => {
    marks.forEach((color, stop) => {
      marks.slice(stop + 1).forEach((other, offset) => {
        expect(
          deficientDeltaE(color[theme], other[theme]),
          `marks ${stop} and ${stop + 1 + offset}`,
        ).toBeGreaterThanOrEqual(markGapMin)
      })
    })
  })
})

describe('status colors', () => {
  test.each(themes)('ok, warn and bad read as text on the %s surface', (theme) => {
    const surface = themedColor('surface')[theme]
    for (const name of ['ok', 'warn', 'bad']) {
      expect(contrastRatio(themedColor(name)[theme], surface), name).toBeGreaterThanOrEqual(
        textContrastMin,
      )
    }
  })
})
