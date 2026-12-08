import '../../../src/styles/run.css'
import type { TechnologyBindings, TechnologyMeta } from '../../../src/kit/tech.ts'
import { mountRunPage } from '../../../src/run/mountRunPage.tsx'
import type { CatalogEntry } from '../../../src/technologies/catalog.ts'

const metaModules = import.meta.glob<TechnologyMeta>(
  '../technologies/{late-timer,reducer-listener}/meta.ts',
  { eager: true, import: 'default' },
)

const bindingsModules = import.meta.glob<TechnologyBindings>(
  '../technologies/{late-timer,reducer-listener}/bindings.tsx',
  { import: 'default' },
)

function noCounts(): Promise<unknown> {
  return Promise.resolve(null)
}

const fixtureCatalog = Object.entries(metaModules).map(([path, meta]): CatalogEntry => {
  const loadBindings = bindingsModules[path.replace(/meta\.ts$/, 'bindings.tsx')]
  if (loadBindings === undefined) throw new Error(`${path} has no bindings.tsx next to it`)
  return { meta, loadBindings, loadCounts: noCounts }
})

void mountRunPage(fixtureCatalog)
