import { join } from 'node:path'
import * as react from 'react'
import { describe, expect, it } from 'vitest'
import { readGolden } from '../../scripts/tech/countGate.ts'
import { timerMovedValuesOfMeta } from '../../scripts/tech/loadMetas.ts'
import type { MetaRecord } from '../../scripts/tech/loadMetas.ts'
import {
  checkEqualityToolsListed,
  checkMeta,
  checkNotesNames,
  codeNamesOf,
  reactApiNames,
} from '../../scripts/tech/metaCheck.ts'
import type { NotesNameSources } from '../../scripts/tech/metaCheck.ts'
import { declaredApiOf } from '../../scripts/tech/packageExports.ts'
import {
  camelCaseOf,
  choosePaletteSlot,
  goldenRowIds,
  goldenRowNote,
  ownedPinProblem,
  pascalCaseOf,
  publishedTechnologies,
  similarIds,
  splitPackageSpec,
  validateDocsUrl,
  validatePackageSpecs,
  validateTechnologyId,
  variantNoteOf,
  variantNotesPrompt,
} from '../../scripts/tech/scaffold.ts'
import { packageWarnings } from '../../scripts/tech/steps.ts'
import { timerMovedValuesOf } from '../../src/kit/contractNames.ts'
import { styleSource } from '../../src/site/palette/palette.ts'
import { paletteSlots } from '../../src/site/palette/slots.ts'
import { resolveTechnologyFolder, technologiesDir } from '../../scripts/tech/technologyFolder.ts'

const catalogMetas = new Map<string, MetaRecord>([
  ['reatom', { id: 'reatom', packages: ['@reatom/core', '@reatom/react'], paletteSlot: 0 }],
  [
    'zustand',
    {
      id: 'zustand',
      packages: ['zustand'],
      notes: 'One vanilla store; selectors compute every derived value.',
      paletteSlot: 4,
    },
  ],
  ['reference', { id: 'reference', packages: [], paletteSlot: 7 }],
])

const published = new Set([
  'reatom',
  'redux',
  'jotai',
  'nanostores',
  'zustand',
  'xstate',
  'tanstack-query',
])

const folder = { id: 'library', dir: join(technologiesDir, 'library'), isCatalog: true }

const validMeta: MetaRecord = {
  id: 'library',
  label: 'Library',
  packages: ['library-core', '@scope/library-react'],
  homepage: 'https://library.dev/',
  equalityTools: [{ api: 'select', docs: 'https://library.dev/v1/select' }],
  notes: 'A variant of the zustand port that keeps the board in one store and memoizes nothing.',
  variantOf: 'zustand',
  exceptions: ['no-input-memo'],
  paletteSlot: 8,
}

const zustandNotes = catalogMetas.get('zustand')?.notes

function metaWith(change: MetaRecord) {
  return checkMeta({ ...validMeta, ...change }, folder, { catalogMetas })
}

function nanostoresMetaWith(change: MetaRecord) {
  const nanostores = { ...folder, id: 'nanostores', dir: join(technologiesDir, 'nanostores') }
  return checkMeta({ ...validMeta, id: 'nanostores', ...change }, nanostores, { catalogMetas })
}

describe('meta schema', () => {
  it('accepts a complete meta', () => {
    expect(checkMeta(validMeta, folder, { catalogMetas })).toBeNull()
  })

  it.each([
    ['an id other than the folder', { id: 'other' }, 'meta.ts: id'],
    ['an empty label', { label: ' ' }, 'meta.ts: label'],
    ['a package with a version', { packages: ['library@1.0.0'] }, 'meta.ts: packages[0]'],
    ['a package listed twice', { packages: ['a', 'a'] }, 'meta.ts: packages[1]'],
    ['an http homepage', { homepage: 'http://library.dev' }, 'meta.ts: homepage'],
    [
      'a docs link that is not https',
      { equalityTools: [{ api: 'select', docs: 'library.dev' }] },
      'meta.ts: equalityTools[0].docs',
    ],
    ['an unknown exception', { exceptions: ['no-rules'] }, 'meta.ts: exceptions'],
    [
      'both recompute exceptions',
      { exceptions: ['no-input-memo', 'fixed-inputs'] },
      'meta.ts: exceptions',
    ],
    ['the notes prompt of a variant', { notes: variantNotesPrompt('zustand') }, 'meta.ts: notes'],
    ['a variant of an unknown technology', { variantOf: 'nope' }, 'meta.ts: variantOf'],
    ['a variant without notes', { notes: undefined }, 'meta.ts: notes'],
    ['a variant with blank notes', { notes: ' ' }, 'meta.ts: notes'],
    [
      'a variant that repeats the notes of its source',
      { notes: `  ${String(zustandNotes).replaceAll(' ', '\n')} ` },
      'meta.ts: notes',
    ],
    ['a negative slot', { paletteSlot: -1 }, 'meta.ts: paletteSlot'],
    ['a fractional slot', { paletteSlot: 1.5 }, 'meta.ts: paletteSlot'],
    ['a slot past the palette', { paletteSlot: 10 }, 'meta.ts: paletteSlot'],
    ['a slot another technology holds', { paletteSlot: 4 }, 'meta.ts: paletteSlot'],
    ['an unknown field', { color: 'red' }, 'meta.ts: color'],
  ])('rejects %s', (_, change, where) => {
    expect(metaWith(change)).toMatchObject({ code: 'E-META', where })
  })

  it('accepts either recompute exception next to no-memo and library-timer', () => {
    for (const exceptions of [['fixed-inputs'], ['no-input-memo', 'no-memo'], ['no-memo']]) {
      expect(metaWith({ exceptions }), exceptions.join()).toBeNull()
    }
    for (const exceptions of [['fixed-inputs', 'library-timer'], ['library-timer']]) {
      const timerMeta = { exceptions, timerMovedValues: ['selectedDetails'] }
      expect(nanostoresMetaWith(timerMeta), exceptions.join()).toBeNull()
    }
    expect(metaWith({ exceptions: ['library-timer', 'library-timer'] })).toMatchObject({
      code: 'E-META',
      message: 'an exception is listed twice',
    })
  })

  it('asks for timerMovedValues exactly when library-timer is declared', () => {
    expect(metaWith({ timerMovedValues: ['selectedDetails'] })).toMatchObject({
      code: 'E-META',
      where: 'meta.ts: timerMovedValues',
      message: expect.stringContaining("needs exceptions: ['library-timer']"),
    })
    expect(metaWith({ exceptions: ['fixed-inputs', 'library-timer'] })).toMatchObject({
      code: 'E-META',
      where: 'meta.ts: timerMovedValues',
      message: 'library-timer needs timerMovedValues: the derived values the library timer moves',
    })
  })

  it.each([
    ['an empty list', []],
    ['an unknown derived value', ['selectedDetail']],
    ['a value listed twice', ['selectedDetails', 'selectedDetails']],
    ['a string instead of a list', 'selectedDetails'],
  ])('rejects timerMovedValues as %s', (_, timerMovedValues) => {
    expect(metaWith({ exceptions: ['library-timer'], timerMovedValues })).toMatchObject({
      code: 'E-META',
      where: 'meta.ts: timerMovedValues',
    })
  })

  it('accepts timerMovedValues only as the owner approved them for the id', () => {
    const timerMeta = { exceptions: ['library-timer'], timerMovedValues: ['selectedDetails'] }
    expect(metaWith(timerMeta)).toMatchObject({
      code: 'E-META',
      where: 'meta.ts: timerMovedValues',
      message: expect.stringMatching(
        /^the owner has not approved selectedDetails for library: .*timerMovedApprovals in src\/harness\/goldenCounts\.ts$/,
      ),
      expected: 'no timerMovedValues for library',
    })
    const extended = { ...timerMeta, timerMovedValues: ['selectedDetails', 'topIds'] }
    expect(nanostoresMetaWith(extended)).toMatchObject({
      code: 'E-META',
      where: 'meta.ts: timerMovedValues',
      message: expect.stringContaining('has not approved topIds for nanostores'),
      expected: 'selectedDetails',
    })
    for (const change of [{ exceptions: ['fixed-inputs'] }, { exceptions: undefined }]) {
      expect(nanostoresMetaWith(change)).toMatchObject({
        code: 'E-META',
        where: 'meta.ts: timerMovedValues',
        message: expect.stringContaining(
          'approves selectedDetails for nanostores, but meta.ts does not list it',
        ),
      })
    }
  })

  it('reads timerMovedValues only when library-timer is declared', () => {
    const moved = ['selectedDetails'] as const
    expect(timerMovedValuesOf({ timerMovedValues: moved })).toEqual([])
    expect(timerMovedValuesOf({ exceptions: ['fixed-inputs'], timerMovedValues: moved })).toEqual(
      [],
    )
    expect(timerMovedValuesOf({ exceptions: ['library-timer'], timerMovedValues: moved })).toEqual(
      moved,
    )
    expect(timerMovedValuesOfMeta({ timerMovedValues: [...moved] })).toEqual([])
  })

  it('asks a library port for at least one equality tool', () => {
    expect(checkEqualityToolsListed({ ...validMeta, equalityTools: [] })).toMatchObject({
      code: 'E-META',
      where: 'meta.ts: equalityTools',
    })
    expect(checkEqualityToolsListed({ packages: [], equalityTools: [] })).toBeNull()
    expect(checkEqualityToolsListed(validMeta)).toBeNull()
  })

  it('checks palette slots against the catalog only for catalog folders', () => {
    const fixture = { ...folder, isCatalog: false }
    expect(checkMeta({ ...validMeta, paletteSlot: 4 }, fixture, { catalogMetas })).toBeNull()
  })
})

describe('API names in notes', () => {
  const library = {
    exports: new Set(['compareShallow', 'computed', 'observableRef']),
    members: new Set(['eq', 'box', 'staleTime']),
  }
  const sources: NotesNameSources = {
    names: new Set(['computed', 'useBox', 'store']),
    members: new Set(['eq', 'get']),
    packages: ['library-core'],
    apiOf: (name) =>
      name === 'library-core' ? library : { exports: new Set(), members: new Set() },
  }

  function notesFailure(notes: string, change: Partial<NotesNameSources> = {}) {
    return checkNotesNames({ notes }, { ...sources, ...change })
  }

  it('reads dotted and camelCase names, not words, paths, packages or abbreviations', () => {
    expect(
      codeNamesOf(
        'A computed per value, e.g. comparer.shallow or Object.is; useBox from @scope/library-react, setup().createMachine, jotai/utils, derived-values.md, bindings.tsx, store.ts, Solid.js and v1.2.3.',
      ),
    ).toEqual(['comparer.shallow', 'Object.is', 'useBox', 'createMachine'])
  })

  it.each([
    ['a name the sources use', 'Cards read useBox.'],
    ['a name the packages export', 'compareShallow keeps lists.'],
    ['a member of a name the sources use', 'store.get reads it.'],
    ['an instance member the code reads and the packages declare', 'a computed list gets atom.eq.'],
    ['a built-in', 'Object.is compares, as useSyncExternalStore does.'],
    ['a member of a name the packages export', 'computed.box holds it.'],
    ['an option the packages declare and the code leaves at its default', 'Keeps the staleTime.'],
    ['a React API the code does not call', 'No React.memo, useCallback or useEffect.'],
    ['a timer the library runs', 'The library notifies on setTimeout, not queueMicrotask.'],
  ])('accepts %s', (_, notes) => {
    expect(notesFailure(notes)).toBeNull()
  })

  it.each([
    [
      'a namespace the pinned version no longer exports',
      'comparer.shallow keeps lists.',
      'comparer.shallow',
    ],
    ['a camelCase name nothing knows', 'Cards read useStaleBox.', 'useStaleBox'],
    ['a member the packages do not declare', 'A list gets atom.get.', 'atom.get'],
  ])('rejects %s', (_, notes, name) => {
    expect(notesFailure(notes)).toMatchObject({
      code: 'E-META',
      where: 'meta.ts: notes',
      message: expect.stringContaining(`notes name ${name}, but no source of the folder uses`),
      actual: JSON.stringify([name]),
    })
  })

  it.each([
    ['a name the sources use', 'store.struct', 'struct'],
    ['a name the sources use and the packages export', 'computed.struct', 'struct'],
    ['a name only the packages export', 'observableRef.deep', 'deep'],
  ])('rejects a member nothing knows of %s', (_, name, member) => {
    expect(notesFailure(`Keeps lists with ${name}.`)).toMatchObject({
      code: 'E-META',
      message: expect.stringContaining(
        `notes name ${name}, but no source of the folder reads .${member} and the type declarations of library-core do not declare it;`,
      ),
      actual: JSON.stringify([name]),
    })
  })

  it('names unknown owners and unknown members apart', () => {
    expect(notesFailure('comparer.shallow and computed.struct.')).toMatchObject({
      message: expect.stringMatching(
        /^notes name comparer\.shallow and computed\.struct, but no source of the folder uses comparer and the type declarations of library-core do not export it, and no source of the folder reads \.struct and the type declarations of library-core do not declare it;/,
      ),
    })
  })

  it('vouches only for React APIs the installed react exports', () => {
    expect(Object.keys(react)).toEqual(expect.arrayContaining([...reactApiNames]))
  })

  it('lists every unknown name and says when no package is listed', () => {
    expect(notesFailure('comparer.shallow and useStaleBox.', { packages: [] })).toMatchObject({
      message: expect.stringMatching(
        /^notes name comparer\.shallow and useStaleBox, but no source of the folder uses comparer and useStaleBox and meta\.packages lists no package;/,
      ),
    })
  })

  it('reads exports and members from the type declarations of an installed package', () => {
    expect(declaredApiOf('jotai').exports).toContain('selectAtom')
    expect(declaredApiOf('nanostores').members).toContain('eq')
    expect(declaredApiOf('@tanstack/react-query').exports).toContain('notifyManager')
    expect(declaredApiOf('zustand').exports).not.toContain('comparer')
    expect(declaredApiOf('@reduxjs/toolkit').members).toContain('devModeChecks')
    expect(declaredApiOf('@reduxjs/toolkit').exports).not.toContain('devModeChecks')
  })
})

describe('verify:tech target', () => {
  it('resolves a catalog id and refuses an unknown one with E-USAGE', () => {
    expect(resolveTechnologyFolder('reference')).toEqual({
      id: 'reference',
      dir: join(technologiesDir, 'reference'),
      isCatalog: true,
    })
    expect(resolveTechnologyFolder('missing')).toMatchObject({ code: 'E-USAGE', where: 'missing' })
  })
})

describe('new-tech inputs', () => {
  it('accepts folder-safe unique ids only', () => {
    expect(validateTechnologyId('mobx', ['zustand'])).toBeNull()
    expect(validateTechnologyId('tanstack-query', [])).toBeNull()
    for (const id of ['MobX', 'mob_x', '1mobx', 'mobx-', '-mobx', 'mo--bx', 'a/b', '']) {
      expect(validateTechnologyId(id, []), id).not.toBeNull()
    }
    expect(validateTechnologyId('zustand', ['zustand'])).toBe(
      'src/technologies/zustand already exists',
    )
    expect(validateTechnologyId('a'.repeat(41), [])).toMatch(/at most 40/)
  })

  it('accepts https docs only', () => {
    expect(validateDocsUrl('https://mobx.js.org/README.html')).toBeNull()
    expect(validateDocsUrl('http://mobx.js.org')).not.toBeNull()
    expect(validateDocsUrl('mobx.js.org')).not.toBeNull()
  })

  it('reads package specs with and without versions and rejects app packages', () => {
    expect(splitPackageSpec('mobx')).toEqual({ name: 'mobx', version: null })
    expect(splitPackageSpec('mobx@6.13.7')).toEqual({ name: 'mobx', version: '6.13.7' })
    expect(splitPackageSpec('@scope/name@1.0.0')).toEqual({ name: '@scope/name', version: '1.0.0' })
    expect(validatePackageSpecs(['mobx', 'mobx-react-lite@4.1.0'])).toBeNull()
    expect(validatePackageSpecs(['react'])).toMatch(/belongs to the app/)
    expect(validatePackageSpecs(['Not A Package'])).toMatch(/not an npm package name/)
    expect(validatePackageSpecs(['mobx', 'mobx@1.0.0'])).toMatch(/listed twice/)
  })

  it('names generated code after the id', () => {
    expect(pascalCaseOf('tanstack-query')).toBe('TanstackQuery')
    expect(camelCaseOf('tanstack-query')).toBe('tanstackQuery')
  })
})

describe('new-tech guidance', () => {
  const golden = readGolden()
  const known = [...goldenRowIds(golden), ...publishedTechnologies()]

  it('says whether the id has a golden row', () => {
    expect(goldenRowIds(golden)).toEqual([
      'jotai',
      'nanostores',
      'reatom',
      'redux',
      'tanstack-query',
      'xstate',
      'zustand',
    ])
    expect(goldenRowNote('redux', golden)).toMatch(/has a redux row, so the port must match it/)
    expect(goldenRowNote('xstate', golden)).toMatch(/has a xstate row, so the port must match it/)
    expect(goldenRowNote('tanstack-query', golden)).toMatch(
      /has a tanstack-query row, but it only records the legacy port.*never compared with that row.*must equal the reference/,
    )
    expect(goldenRowNote('mobx', golden)).toMatch(
      /none for mobx.*needs the human's approval.*library-timer means its timerMovedValues need the owner/,
    )
    expect(
      goldenRowNote('zustand-fast', golden, { exceptions: ['no-input-memo'], sourceId: 'zustand' }),
    ).toMatch(
      /copies no-input-memo from zustand, so its recomputes are self-certified: ask the human before keeping the exception$/,
    )
    expect(
      goldenRowNote('nanostores-lazy', golden, {
        exceptions: ['fixed-inputs', 'library-timer'],
        sourceId: 'nanostores',
      }),
    ).toMatch(
      /copies fixed-inputs and library-timer from nanostores.*timerMovedApprovals in src\/harness\/goldenCounts\.ts, or E-META fails$/,
    )
  })

  it('warns about an id that contains or is contained in a golden or published id', () => {
    expect(similarIds('redux-toolkit', known)).toEqual(['redux'])
    expect(similarIds('tanstack', known)).toEqual(['tanstack-query'])
    expect(similarIds('mobx', known)).toEqual([])
    expect(similarIds('redux', known)).toEqual([])
    expect(similarIds('zustand-fast', known, 'zustand')).toEqual([])
  })

  it('refuses to change the pin of a package another technology owns', () => {
    const pins = { zustand: '5.1.0', '@reatom/core': '1001.3.0' }
    expect(ownedPinProblem(['zustand@5.2.0'], 'zustand-fast', catalogMetas, pins)).toBe(
      "zustand belongs to zustand (pinned at 5.1.0), and a technology never changes the pin of another technology's package; pass zustand without @5.2.0 to reuse 5.1.0",
    )
    expect(
      ownedPinProblem(['mobx', 'mobx-react-lite@4.1.0'], 'mobx', catalogMetas, pins),
    ).toBeNull()
    expect(ownedPinProblem(['zustand@5.2.0'], 'zustand', catalogMetas, pins)).toBeNull()
  })

  it('warns about third-party helpers and more packages than a core and a binding', () => {
    expect(packageWarnings(['library-core', 'library-react'])).toEqual([])
    expect(packageWarnings(['zustand', 'reselect'])).toEqual([
      "reselect is a known third-party memoization or equality helper; docs/fairness.md allows only the library's own tools",
    ])
    expect(packageWarnings(['library-core', 'library-react', 'library-utils'])).toEqual([
      'meta.packages lists 3 packages, more than a core and a React binding; each must be part of the library',
    ])
  })
})

describe('variant notes', () => {
  it('names the variant and asks what it changes before the first section', () => {
    const source =
      '# Derived values: Zustand\n\nPackages: `zustand@5.1.0`.\n\n## Exceptions\n\nNone.\n'
    const note = variantNoteOf(source, 'Zustand (fast)', 'zustand')
    const lines = note.split('\n')
    expect(lines[0]).toBe('# Derived values: Zustand (fast)')
    expect(lines.indexOf('## Variant')).toBeLessThan(lines.indexOf('## Exceptions'))
    expect(note).toContain('[fill in] What this variant changes against `zustand`')
    expect(note).toContain('Packages: `zustand@5.1.0`.')
  })
})

function shownSlotOf(technology: string) {
  const identities = [...catalogMetas].map(([id, meta]) => ({
    id,
    label: id,
    paletteSlot: Number(meta.paletteSlot),
  }))
  const { color, marker } = styleSource(identities)(technology)
  return paletteSlots.findIndex((slot) => slot.color === color && slot.marker === marker)
}

describe('palette slots', () => {
  it('reads every technology of the published passes', () => {
    expect([...publishedTechnologies()].sort()).toEqual([...published].sort())
  })

  it('gives a published technology without a folder the slot the site already shows', () => {
    const shown = shownSlotOf('redux')
    expect(shown).toBeGreaterThanOrEqual(0)
    expect(choosePaletteSlot('redux', catalogMetas, published)).toBe(shown)
    expect(choosePaletteSlot('jotai', catalogMetas, published)).toBe(shownSlotOf('jotai'))
  })

  it('keeps the slot of a technology that already has a folder', () => {
    expect(choosePaletteSlot('zustand', catalogMetas, published)).toBe(4)
  })

  it('gives a new technology the first free slot, the same on every call', () => {
    expect(choosePaletteSlot('mobx', catalogMetas, published)).toBe(1)
    expect(choosePaletteSlot('mobx', catalogMetas, published)).toBe(
      choosePaletteSlot('mobx', catalogMetas, published),
    )
  })

  it('finds no slot once every slot of the palette is taken', () => {
    const full = new Map<string, MetaRecord>(
      paletteSlots.map((_, slot) => [`library-${slot}`, { paletteSlot: slot }]),
    )
    expect(choosePaletteSlot('mobx', full, new Set())).toBeNull()
    expect(choosePaletteSlot('redux', full, published)).toBeNull()
  })
})
