import type { MethodologySection } from './methodologySections.ts'
import { methodologyOrder } from './methodologySections.ts'

export function sectionLookOf(section: MethodologySection) {
  const position = methodologyOrder.indexOf(section)
  return { mark: String(position + 1) }
}
