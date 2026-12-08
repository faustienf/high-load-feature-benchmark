// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { format, resolveConfig } from 'prettier'
import { afterEach, describe, expect, it } from 'vitest'
import { readGolden } from '../../scripts/tech/countGate.ts'
import { errorCodeEntry } from '../../scripts/tech/errorCodes.ts'
import type { ErrorCode, Failure } from '../../scripts/tech/errorCodes.ts'
import type { MetaRecord } from '../../scripts/tech/loadMetas.ts'
import { readWorkspace } from '../../scripts/tech/manifestCheck.ts'
import type { ManifestBase } from '../../scripts/tech/manifestCheck.ts'
import { checkNoteAndManifest } from '../../scripts/tech/noteAndManifest.ts'
import { scaffoldFiles } from '../../scripts/tech/scaffold.ts'
import {
  checkBoundaries,
  checkCompiler,
  checkMetaAndPackages,
  defaultStepContext,
  failureOfContractProblem,
} from '../../scripts/tech/steps.ts'
import { readManifest, repoRoot } from '../../scripts/tech/technologyFolder.ts'
import type { TechnologyBindings, TechnologyMeta } from '../../src/kit/tech.ts'
import { checkContract, checkRemount } from '../../src/kit/testing/technologyContract.tsx'
import type { ContractCell } from '../../src/kit/testing/technologyContract.tsx'
import { technologyCatalog } from '../../src/technologies/catalog.ts'

const fixturesDir = join(repoRoot, 'test/fixtures/technologies')
const currentManifestBase: ManifestBase = {
  label: 'the current package.json',
  snapshot: { packageJson: readManifest(), workspace: readWorkspace() },
  hasTechnologyPins: true,
}
const quickCell: ContractCell = { users: 60, seconds: 4, rate: 100, scale: 1 }

const expectedCodes: Readonly<Record<string, ErrorCode | null>> = {
  sound: null,
  stub: 'E-NOT-IMPLEMENTED',
  'missing-hook': 'E-HOOKS',
  'side-effect-twice': 'E-SIDE-EFFECTS',
  'bypassed-derive': 'E-RECOMPUTES',
  'no-equality': 'E-WASTED',
  timer: 'E-FORBIDDEN-API',
  'late-timer': 'E-FORBIDDEN-API',
  'global-read': 'E-GLOBALS',
  'unlisted-package': 'E-IMPORTS',
  'leaky-store': 'E-LEAK',
  'undeclared-exception': 'E-RECOMPUTES',
  'unused-package': 'E-PACKAGES',
  'unhandled-event': 'E-RUNTIME',
  'stale-view': 'E-VIEWS',
  'compiler-opt-out': 'E-COMPILER',
  'remounting-provider': 'E-CONTRACT-KINDS',
  'deferred-notify': null,
  'uncaptured-timer': 'E-VIEWS',
  'comparator-call': 'E-COMPARATOR',
  'reducer-listener': null,
  'stale-api-notes': 'E-META',
  'shared-options': 'E-MODULE-SCOPE',
}

const noteChecked = new Set(['sound', 'deferred-notify', 'reducer-listener'])

const catalogMetas = new Map<string, MetaRecord>(
  technologyCatalog.map(({ meta }) => [meta.id, meta as unknown as MetaRecord]),
)

async function defaultExportOf(file: string): Promise<unknown> {
  const module: unknown = await import(/* @vite-ignore */ file)
  return typeof module === 'object' && module !== null ? Reflect.get(module, 'default') : undefined
}

function fixtureFolder(id: string) {
  return { id, dir: join(fixturesDir, id), isCatalog: false }
}

async function contractFailure(
  id: string,
  metaChange: Partial<TechnologyMeta> = {},
): Promise<Failure | null> {
  const folder = fixtureFolder(id)
  const loaded = await defaultExportOf(join(folder.dir, 'meta.ts'))
  const meta = { ...(loaded as TechnologyMeta), ...metaChange }
  const sources = checkMetaAndPackages(defaultStepContext(folder, catalogMetas), meta)
  if ('failure' in sources) return sources.failure
  const sourceFailure =
    checkBoundaries(folder, sources) ?? checkCompiler(sources.meta, sources.files)
  if (sourceFailure !== null) return sourceFailure
  const bindings = await defaultExportOf(join(folder.dir, 'bindings.tsx'))
  const contract = checkContract(bindings, meta, [quickCell])
  if (contract !== null) return failureOfContractProblem(contract)
  const leak = checkRemount(bindings as TechnologyBindings)
  return leak === null ? null : failureOfContractProblem(leak)
}

async function noteAndManifestFailure(id: string): Promise<Failure | null> {
  const folder = fixtureFolder(id)
  const meta = (await defaultExportOf(join(folder.dir, 'meta.ts'))) as MetaRecord
  const packages = Array.isArray(meta.packages) ? meta.packages.map(String) : []
  return checkNoteAndManifest({
    folder,
    meta,
    packages,
    catalogMetas,
    pinned: null,
    manifestBase: currentManifestBase,
  })
}

async function browserFreeFailure(id: string): Promise<Failure | null> {
  const failure = await contractFailure(id)
  if (failure !== null || !noteChecked.has(id)) return failure
  return noteAndManifestFailure(id)
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('verify:tech on the fixtures', () => {
  it.each(Object.entries(expectedCodes))(
    '%s stops with %s',
    async (id, code) => {
      const failure = await browserFreeFailure(id)
      expect(failure?.code ?? null, failure?.message).toBe(code)
    },
    30_000,
  )

  it('reaches at least twelve different codes with the broken fixtures', () => {
    const codes = Object.values(expectedCodes).filter((code) => code !== null)
    expect(new Set(codes).size).toBeGreaterThanOrEqual(12)
  })

  it('holds a technology without a recompute exception to the exact reference recomputes', async () => {
    const failure = await browserFreeFailure('undeclared-exception')
    expect(failure?.message).toMatch(/must be recomputed exactly when one of its inputs changes/)
  })

  it('lets fixed-inputs exceed the reference like no-input-memo, never fall below it', async () => {
    expect(await contractFailure('sound', { exceptions: ['fixed-inputs'] })).toBeNull()
    expect(
      await contractFailure('bypassed-derive', { exceptions: ['fixed-inputs'] }),
    ).toMatchObject({ code: 'E-RECOMPUTES', expected: expect.stringMatching(/^at least /) })
  })

  it('runs step 8 on the sound fixture', async () => {
    expect(await noteAndManifestFailure('sound')).toBeNull()
  })

  it('reaches E-CONTRACT-KINDS through extra mounts while every view stays right', async () => {
    expect(await browserFreeFailure('remounting-provider')).toMatchObject({
      code: 'E-CONTRACT-KINDS',
      where: expect.stringMatching(/: board mounts$/),
      expected: '0',
    })
  })

  it('lists every missing piece of the stub, not only the first', async () => {
    const failure = await browserFreeFailure('stub')
    expect(failure?.message).toBe(
      '16 pieces still throw notImplemented(): createStore, usePresenceCounts, useTotalScore, useFollowedOnline, useVisibleStats, useUnread, useClock, useFilterBar, useVisibleIds, useCard, useTopIds, useLeaderboardRow, useSelected, useFeatureBucket, useFeatureStatus, useFeatureData',
    )
    expect(failure?.details).toHaveLength(16)
    expect(failure?.details?.[0]).toMatch(/^store\.ts:\d+:\d+ createStore$/)
  })

  it('lets library notifications captured with deferred.capture update the views between events', async () => {
    expect(await browserFreeFailure('deferred-notify')).toBeNull()
    const uncaptured = await browserFreeFailure('uncaptured-timer')
    expect(uncaptured).toMatchObject({ code: 'E-VIEWS' })
    expect(errorCodeEntry('E-VIEWS').fix).toMatch(/deferred\.capture.*library-timer/)
  })

  it('stops a call of the shared comparator in step 2', async () => {
    expect(await browserFreeFailure('comparator-call')).toMatchObject({
      code: 'E-COMPARATOR',
      where: expect.stringMatching(/^store\.ts:\d+:\d+$/),
      actual: 'calls',
    })
  })

  it('stops notes that name an API neither the sources nor the packages know in step 1', async () => {
    expect(await browserFreeFailure('stale-api-notes')).toMatchObject({
      code: 'E-META',
      where: 'meta.ts: notes',
      message: expect.stringMatching(
        /^notes name comparer\.shallow, but no source of the folder uses comparer and the type declarations of zustand do not export it;/,
      ),
      actual: '["comparer.shallow"]',
    })
  })

  it('stops a module-level options object handed to a library function in step 2', async () => {
    expect(await browserFreeFailure('shared-options')).toMatchObject({
      code: 'E-MODULE-SCOPE',
      where: expect.stringMatching(/^store\.ts:\d+:\d+$/),
      message: expect.stringMatching(/from @reduxjs\/toolkit at store\.ts:\d+:\d+;/),
      actual: 'hands the module-level object keepShallowEqualResult to createSelector()',
    })
  })

  it('names the first divergence of a broken contract', async () => {
    const failure = await browserFreeFailure('side-effect-twice')
    expect(failure).toMatchObject({
      where: expect.stringMatching(/^60 users, 4 s, rate 100, scale 1: side effect \d+/),
      expected: '1 run',
      actual: '2 runs',
    })
  })
})

describe('the stub fixture', () => {
  it('is exactly what pnpm new-tech writes, after prettier', async () => {
    const generated = scaffoldFiles({
      id: 'stub',
      label: 'Stub',
      packages: ['zustand'],
      docs: 'https://github.com/pmndrs/zustand/tree/v5.1.0/docs',
      paletteSlot: 9,
      kitImport: '../../../../src/kit/tech.ts',
      versions: { zustand: '5.1.0' },
      golden: readGolden(),
    })
    for (const [file, content] of Object.entries(generated)) {
      const path = join(fixturesDir, 'stub', file)
      const config = await resolveConfig(path)
      const formatted = await format(content, { ...config, filepath: path })
      expect(formatted, file).toBe(readFileSync(path, 'utf8'))
    }
  })
})
