import { join } from 'node:path'
import type { PinnedCounts } from '../../src/harness/pinnedCounts.ts'
import { readGolden } from './countGate.ts'
import type { Failure } from './errorCodes.ts'
import type { MetaRecord } from './loadMetas.ts'
import { packagesOfMeta } from './loadMetas.ts'
import { checkManifest, otherTechnologies } from './manifestCheck.ts'
import type { ManifestBase } from './manifestCheck.ts'
import { checkNote } from './noteCheck.ts'
import { readManifest, technologiesDir } from './technologyFolder.ts'
import type { TechnologyFolder } from './technologyFolder.ts'

export type NoteAndManifestInput = {
  folder: TechnologyFolder
  meta: MetaRecord
  packages: readonly string[]
  catalogMetas: ReadonlyMap<string, MetaRecord>
  pinned: PinnedCounts | null
  pinnedSource?: string
  manifestBase?: ManifestBase
}

export function checkNoteAndManifest(input: NoteAndManifestInput): Failure | null {
  const { folder, meta, catalogMetas } = input
  const ownPackages = new Set(input.packages)
  const technologyPackages = new Set([
    ...[...catalogMetas.values()].flatMap((each) => packagesOfMeta(each)),
    ...ownPackages,
  ])
  const others = otherTechnologies(
    folder.id,
    [...catalogMetas].map(([id, each]) => ({
      id,
      packages: packagesOfMeta(each),
      dir: join(technologiesDir, id),
    })),
  )
  const noteFailure = checkNote(folder, {
    technology: folder.id,
    meta,
    pinned: input.pinned,
    pinnedSource: input.pinnedSource,
    golden: readGolden(),
    versions: readManifest().dependencies ?? {},
  })
  if (noteFailure !== null) return noteFailure
  return checkManifest({ ownPackages, technologyPackages, others }, input.manifestBase)
}
