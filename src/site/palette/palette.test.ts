import { describe, expect, test } from 'vitest'
import { technologyMetas } from '../../technologies/metas.ts'
import { buildPalette, styleSource, technologyStyle } from './palette.ts'
import type { TechnologyStyle } from './palette.ts'
import { paletteSlots } from './slots.ts'
import { contrastRatio, deficientDeltaE, deltaE, oklabLightness } from './testing/colorMath.ts'
import { heatStops } from './testing/heatStops.ts'
import { themedColor, themes } from './testing/themeTokens.ts'

const seriesContrastMin = 3
const textContrastMin = 4.5
const tintContrastMin = 5
const deficientDeltaMin = 8
const normalDeltaMin = 15
const ordinalLightnessStepMin = 0.06

const chartSurface = themedColor('chart-surface')

function slotIndexOf({ color, marker }: TechnologyStyle) {
  return paletteSlots.findIndex(
    (slot) =>
      slot.color === color &&
      slot.marker.shape === marker.shape &&
      slot.marker.isHollow === marker.isHollow,
  )
}

const slotPairs = paletteSlots.flatMap((left, leftIndex) =>
  paletteSlots.slice(leftIndex + 1).map((right, offset) => ({
    name: `slots ${leftIndex + 1} and ${leftIndex + offset + 2}`,
    left,
    right,
  })),
)

describe('technology slots', () => {
  test('the first seven keep the published hues in order', () => {
    expect(paletteSlots.slice(0, 7).map((slot) => slot.color)).toEqual([
      '#3987e5',
      '#d95926',
      '#199e70',
      '#c98500',
      '#d55181',
      '#008300',
      '#9085e9',
    ])
    expect(paletteSlots).toHaveLength(10)
  })

  test.each(themes)('every slot reaches 3:1 on the %s chart surface', (theme) => {
    for (const slot of paletteSlots) {
      expect(contrastRatio(slot.color, chartSurface[theme])).toBeGreaterThanOrEqual(
        seriesContrastMin,
      )
    }
  })

  test('every slot has its own color', () => {
    const colors = paletteSlots.map(({ color }) => color.toLowerCase())
    expect(new Set(colors).size).toBe(paletteSlots.length)
  })

  test('every slot has its own marker', () => {
    const markers = paletteSlots.map(({ marker }) => `${marker.shape}:${marker.isHollow}`)
    expect(new Set(markers).size).toBe(paletteSlots.length)
  })

  test('slots that colour alone cannot tell apart use different marker shapes', () => {
    const confusable = slotPairs.filter(
      ({ left, right }) =>
        deficientDeltaE(left.color, right.color) < deficientDeltaMin ||
        deltaE(left.color, right.color) < normalDeltaMin,
    )
    expect(confusable.length).toBeGreaterThan(0)
    for (const { name, left, right } of confusable) {
      expect(left.marker.shape, name).not.toBe(right.marker.shape)
    }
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

  test.each(themes)('worse stops move away from the %s surface in lightness', (theme) => {
    const surfaceLightness = oklabLightness(chartSurface[theme])
    const distances = heat.map((color) => Math.abs(oklabLightness(color[theme]) - surfaceLightness))
    distances.slice(1).forEach((distance, index) => {
      expect(distance - (distances[index] ?? 0)).toBeGreaterThanOrEqual(ordinalLightnessStepMin)
    })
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

describe('panel tints', () => {
  test.each(themes)('every tint reads as text on the %s surfaces', (theme) => {
    const surfaces = [themedColor('surface')[theme], themedColor('surface-raised')[theme]]
    for (const name of ['tint-1', 'tint-2', 'tint-3', 'tint-4']) {
      for (const surface of surfaces) {
        expect(contrastRatio(themedColor(name)[theme], surface), name).toBeGreaterThanOrEqual(
          tintContrastMin,
        )
      }
    }
  })
})
