import { panelFrames, panelTintAt } from '../ui/panelTint.ts'
import type { MethodologySection } from './methodologySections.ts'
import { methodologyOrder } from './methodologySections.ts'

export function sectionLookOf(section: MethodologySection) {
  const position = methodologyOrder.indexOf(section)
  const tint = panelTintAt(position)
  const frame = panelFrames[tint]
  return { tint, mark: String(position + 1), color: frame.color, text: frame.mark }
}
