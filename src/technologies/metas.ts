import type { TechnologyMeta } from '../kit/tech.ts'

const metaModules = import.meta.glob<TechnologyMeta>('./*/meta.ts', {
  eager: true,
  import: 'default',
})

function folderOf(path: string) {
  const folder = path.split('/')[1]
  if (folder === undefined) throw new Error(`cannot read a technology folder from ${path}`)
  return folder
}

function metaInItsFolder([path, meta]: [string, TechnologyMeta]) {
  const folder = folderOf(path)
  if (meta.id !== folder) {
    throw new Error(`technology ${meta.id} must live in src/technologies/${meta.id}, not ${folder}`)
  }
  return meta
}

export const technologyMetas: readonly TechnologyMeta[] = Object.entries(metaModules)
  .map(metaInItsFolder)
  .sort((left, right) => left.id.localeCompare(right.id))

export function findTechnologyMeta(id: string): TechnologyMeta | undefined {
  return technologyMetas.find((meta) => meta.id === id)
}
