import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isFailure, readGolden, readPinnedCountsOf } from '../../scripts/tech/countGate.ts'
import type { MetaRecord } from '../../scripts/tech/loadMetas.ts'
import { checkNote } from '../../scripts/tech/noteCheck.ts'
import {
  checkBoundaries,
  checkCompiler,
  checkMetaAndPackages,
  defaultStepContext,
} from '../../scripts/tech/steps.ts'
import { catalogIds, readManifest, technologiesDir } from '../../scripts/tech/technologyFolder.ts'

const ids = catalogIds()

async function metaOf(id: string): Promise<MetaRecord> {
  const module: unknown = await import(/* @vite-ignore */ join(technologiesDir, id, 'meta.ts'))
  const meta: unknown =
    typeof module === 'object' && module !== null ? Reflect.get(module, 'default') : null
  return typeof meta === 'object' && meta !== null ? (meta as MetaRecord) : {}
}

const catalogMetas = new Map<string, MetaRecord>(
  await Promise.all(ids.map(async (id) => [id, await metaOf(id)] as const)),
)

describe.each(ids)('the static verify:tech checks of %s', (id) => {
  const folder = { id, dir: join(technologiesDir, id), isCatalog: true }
  const meta = catalogMetas.get(id) ?? {}

  it('passes steps 1, 2 and the compiler check of step 3', () => {
    const sources = checkMetaAndPackages(defaultStepContext(folder, catalogMetas), meta)
    if ('failure' in sources) expect.fail(`${sources.failure.code}: ${sources.failure.message}`)
    expect(checkBoundaries(folder, sources)).toBeNull()
    expect(checkCompiler(sources.meta, sources.files)).toBeNull()
  })

  it('has a note whose arithmetic and pins match package.json and counts.json', () => {
    const pinned = readPinnedCountsOf(folder)
    if (isFailure(pinned)) expect.fail(`${pinned.code}: ${pinned.message}`)
    expect(pinned, 'counts.json').not.toBeNull()
    const failure = checkNote(folder, {
      technology: id,
      meta,
      pinned,
      golden: readGolden(),
      versions: readManifest().dependencies ?? {},
    })
    expect(failure).toBeNull()
  })
})
