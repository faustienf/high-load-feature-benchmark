import { join } from 'node:path'
import { runnerImport } from 'vite'
import { derivedNames } from '../../src/core/types.ts'
import type { DerivedName } from '../../src/core/types.ts'
import {
  declaresLibraryTimer,
  libraryTimerException,
  recomputeExceptionOf,
  timerMovedValuesOf,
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

export function declaresLibraryTimerMeta(meta: MetaRecord | undefined) {
  return declaresLibraryTimer(exceptionsOfMeta(meta))
}

export function isDerivedName(name: unknown): name is DerivedName {
  const names: readonly unknown[] = derivedNames
  return names.includes(name)
}

export function timerMovedValuesOfMeta(meta: MetaRecord | undefined): readonly DerivedName[] {
  const values = meta?.timerMovedValues
  return timerMovedValuesOf({
    exceptions: exceptionsOfMeta(meta),
    timerMovedValues: Array.isArray(values) ? values.filter(isDerivedName) : [],
  })
}

export function approvedExceptionsOfMeta(meta: MetaRecord | undefined): string[] {
  const recompute = recomputeExceptionOfMeta(meta)
  return [
    ...(recompute === null ? [] : [recompute]),
    ...(declaresLibraryTimerMeta(meta) ? [libraryTimerException] : []),
  ]
}

export async function timerMovedValuesOfCatalog(): Promise<Record<string, readonly DerivedName[]>> {
  const metas = await loadCatalogMetas()
  const moved = [...metas].map(([id, meta]) => [id, timerMovedValuesOfMeta(meta)] as const)
  return Object.fromEntries(moved.filter(([, values]) => values.length > 0))
}
