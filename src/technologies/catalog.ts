import type { TechnologyBindings, TechnologyMeta } from '../kit/tech.ts'
import { technologyMetas } from './metas.ts'

export type CatalogEntry = {
  meta: TechnologyMeta
  loadBindings(): Promise<TechnologyBindings>
  loadCounts(): Promise<unknown>
}

const bindingsModules = import.meta.glob<TechnologyBindings>('./*/bindings.tsx', {
  import: 'default',
})

const countsModules = import.meta.glob<unknown>('./*/counts.json', { import: 'default' })

function noCounts(): Promise<unknown> {
  return Promise.resolve(null)
}

function entryOf(meta: TechnologyMeta): CatalogEntry {
  const loadBindings = bindingsModules[`./${meta.id}/bindings.tsx`]
  if (loadBindings === undefined) throw new Error(`technology ${meta.id} has no bindings.tsx`)
  return { meta, loadBindings, loadCounts: countsModules[`./${meta.id}/counts.json`] ?? noCounts }
}

export const technologyCatalog: readonly CatalogEntry[] = technologyMetas.map(entryOf)

export function findTechnology(id: string): CatalogEntry | undefined {
  return technologyCatalog.find((entry) => entry.meta.id === id)
}
