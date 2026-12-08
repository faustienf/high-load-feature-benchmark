import { join } from 'node:path'
import { runnerImport } from 'vite'
import {
  isCountedAtRealtimeOnly,
  libraryTimerException,
  recomputeExceptionOf,
} from '../../src/kit/contractNames.ts'
import type { RecomputeException } from '../../src/kit/contractNames.ts'
import { catalogIds, technologiesDir } from './technologyFolder.ts'

export type MetaRecord = Readonly<Record<string, unknown>>

function isRecord(value: unknown): value is MetaRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function loadDefaultExport(file: string): Promise<unknown> {
  const { module } = await runnerImport<unknown>(file, { logLevel: 'silent' })
  return isRecord(module) ? module.default : undefined
}

export async function loadCatalogMetas(): Promise<Map<string, MetaRecord>> {
  const metas = new Map<string, MetaRecord>()
  for (const id of catalogIds()) {
    const meta = await loadDefaultExport(join(technologiesDir, id, 'meta.ts'))
    if (isRecord(meta)) metas.set(id, meta)
  }
  return metas
}

export function packagesOfMeta(meta: MetaRecord | undefined): string[] {
  const packages = meta?.packages
  return Array.isArray(packages) ? packages.filter((name) => typeof name === 'string') : []
}

export function exceptionsOfMeta(meta: MetaRecord | undefined): string[] {
  const exceptions = meta?.exceptions
  return Array.isArray(exceptions) ? exceptions.filter((name) => typeof name === 'string') : []
}

export function recomputeExceptionOfMeta(meta: MetaRecord | undefined): RecomputeException | null {
  return recomputeExceptionOf(exceptionsOfMeta(meta))
}

export function isHeldToReference(meta: MetaRecord | undefined) {
  return recomputeExceptionOfMeta(meta) === null
}

export function isCountedAtRealtimeOnlyMeta(meta: MetaRecord | undefined) {
  return isCountedAtRealtimeOnly(exceptionsOfMeta(meta))
}

export function approvedExceptionsOfMeta(meta: MetaRecord | undefined): string[] {
  const recompute = recomputeExceptionOfMeta(meta)
  return [
    ...(recompute === null ? [] : [recompute]),
    ...(isCountedAtRealtimeOnlyMeta(meta) ? [libraryTimerException] : []),
  ]
}

export async function realtimeOnlyCatalogIds(): Promise<string[]> {
  const metas = await loadCatalogMetas()
  return [...metas].filter(([, meta]) => isCountedAtRealtimeOnlyMeta(meta)).map(([id]) => id)
}
