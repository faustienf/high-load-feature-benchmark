import { itemAt } from '../../core/itemAt.ts'
import type { TechnologyMeta } from '../../kit/tech.ts'
import { technologyMetas } from '../../technologies/metas.ts'
import { fallbackSlotOf, slotIndexOf } from './slotChoice.ts'
import type { PaletteSlot } from './slots.ts'
import { paletteSlots } from './slots.ts'

export type TechnologyStyle = PaletteSlot & {
  technology: string
  label: string
}

export type Palette = {
  styles: readonly TechnologyStyle[]
  of: (technology: string) => TechnologyStyle
}

export type TechnologyIdentity = Pick<TechnologyMeta, 'id' | 'label' | 'paletteSlot'>

export function styleSource(identities: readonly TechnologyIdentity[]) {
  const byId = new Map(identities.map((identity) => [identity.id, identity]))
  const taken = new Set(identities.map((identity) => slotIndexOf(identity.paletteSlot)))
  const styles = new Map<string, TechnologyStyle>()

  function slotOf(technology: string) {
    const identity = byId.get(technology)
    if (identity !== undefined) return slotIndexOf(identity.paletteSlot)
    return fallbackSlotOf(technology, taken)
  }

  return function styleOf(technology: string): TechnologyStyle {
    const known = styles.get(technology)
    if (known !== undefined) return known
    const style = {
      ...itemAt(paletteSlots, slotOf(technology)),
      technology,
      label: byId.get(technology)?.label ?? technology,
    }
    styles.set(technology, style)
    return style
  }
}

export const technologyStyle = styleSource(technologyMetas)

export function buildPalette(technologies: readonly string[]): Palette {
  return {
    styles: technologies.map((technology) => technologyStyle(technology)),
    of: technologyStyle,
  }
}
