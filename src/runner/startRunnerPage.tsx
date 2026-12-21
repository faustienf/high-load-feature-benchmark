import { technologyCatalog } from '../technologies/catalog.ts'
import { mountRunnerPage } from './mountRunnerPage.tsx'

export function startRunnerPage() {
  return mountRunnerPage(technologyCatalog)
}
