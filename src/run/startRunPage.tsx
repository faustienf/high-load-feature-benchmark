import { technologyCatalog } from '../technologies/catalog.ts'
import { mountRunPage } from './mountRunPage.tsx'

export function startRunPage() {
  return mountRunPage(technologyCatalog)
}
