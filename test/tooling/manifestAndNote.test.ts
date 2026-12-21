import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { readGolden } from '../../scripts/tech/countGate.ts'
import {
  checkManifest,
  notedPins,
  readBaseline,
  readWorkspace,
  sharedManifestOf,
} from '../../scripts/tech/manifestCheck.ts'
import type { ManifestBase, ManifestSnapshot } from '../../scripts/tech/manifestCheck.ts'
import { arithmeticOf, checkNote, profileLines, readCount } from '../../scripts/tech/noteCheck.ts'
import type { NoteContext } from '../../scripts/tech/noteCheck.ts'
import { readManifest } from '../../scripts/tech/technologyFolder.ts'
import type { Manifest } from '../../scripts/tech/technologyFolder.ts'
import { goldenRunAt } from '../../src/harness/goldenCounts.ts'
import { buildPinnedCounts } from '../../src/harness/pinnedCounts.ts'
import { technologyCatalog } from '../../src/technologies/catalog.ts'

const catalogPackages = new Set(technologyCatalog.flatMap(({ meta }) => meta.packages))
const current: ManifestSnapshot = { packageJson: readManifest(), workspace: readWorkspace() }
const golden = readGolden()

function withDependency(name: string, version: string): ManifestSnapshot {
  const { packageJson } = current
  return {
    ...current,
    packageJson: { ...packageJson, dependencies: { ...packageJson.dependencies, [name]: version } },
  }
}

function withField(key: string, value: unknown): ManifestSnapshot {
  return { ...current, packageJson: { ...current.packageJson, [key]: value } as Manifest }
}

describe('package.json scope', () => {
  it('keeps the baseline equal to package.json without technology packages and the workspace', () => {
    expect(readBaseline()).toEqual({
      packageJson: sharedManifestOf(current.packageJson, catalogPackages),
      workspace: current.workspace,
    })
  })

  const gitBase: ManifestBase = { label: 'git', snapshot: current, hasTechnologyPins: true }
  const baselineBase: ManifestBase = {
    label: 'baseline',
    snapshot: readBaseline(),
    hasTechnologyPins: false,
  }
  const ownPackages = new Set(['library-core'])
  const technologyPackages = new Set([...catalogPackages, 'library-core'])
  const zustandNote = 'Packages: `zustand@5.1.0`. Docs: <https://zustand.docs.pmnd.rs/>'
  const scope = {
    ownPackages,
    technologyPackages,
    others: [{ id: 'zustand', packages: ['zustand'], note: zustandNote }],
  }
  const bases = [
    ['git', gitBase],
    ['the baseline', baselineBase],
  ] as const

  it.each(bases)('allows adding the own packages against %s', (_, base) => {
    expect(checkManifest(scope, base, withDependency('library-core', '1.0.0'))).toBeNull()
  })

  it.each(bases)('rejects a React bump against %s', (_, base) => {
    expect(checkManifest(scope, base, withDependency('react', '19.9.9'))).toMatchObject({
      code: 'E-MANIFEST',
      where: 'package.json: dependencies.react',
      expected: current.packageJson.dependencies?.react,
      actual: '19.9.9',
    })
  })

  it.each(bases)('rejects a package no meta lists against %s', (_, base) => {
    expect(checkManifest(scope, base, withDependency('lodash', '4.17.21'))).toMatchObject({
      where: 'package.json: dependencies.lodash',
    })
  })

  it.each(bases)(
    'rejects changed scripts, dev dependencies and overrides against %s',
    (_, base) => {
      const scripts = { ...(current.packageJson.scripts as object), verify: 'echo skipped' }
      const vite = { ...current.packageJson.devDependencies, vite: '9.0.0' }
      for (const [key, value] of [
        ['scripts', scripts],
        ['devDependencies', vite],
        ['packageManager', 'pnpm@13.0.0'],
        ['pnpm', { overrides: { react: '19.0.0' } }],
      ] as const) {
        expect(checkManifest(scope, base, withField(key, value)), key).toMatchObject({
          code: 'E-MANIFEST',
          where: `package.json: ${key}`,
        })
      }
    },
  )

  it.each(bases)('rejects a changed pnpm-workspace.yaml against %s', (_, base) => {
    const workspace = { ...current, workspace: 'minimumReleaseAge: 0\n' }
    expect(checkManifest(scope, base, workspace)).toMatchObject({
      code: 'E-MANIFEST',
      where: 'pnpm-workspace.yaml',
    })
  })

  it.each(bases)('rejects a bump of another technology package against %s', (_, base) => {
    expect(checkManifest(scope, base, withDependency('zustand', '5.2.0'))).toMatchObject({
      code: 'E-MANIFEST',
      where: 'package.json: dependencies.zustand',
      expected: '5.1.0',
      actual: '5.2.0',
    })
  })

  it('reads the pins a note names', () => {
    const note =
      'Packages: `@reatom/core@1001.3.0`, `@reatom/react@1001.0.1`. Docs: <https://x.dev>'
    expect([...notedPins(note)]).toEqual([
      ['@reatom/core', '1001.3.0'],
      ['@reatom/react', '1001.0.1'],
    ])
  })
})

describe('derived values note', () => {
  const dir = mkdtempSync(join(tmpdir(), 'note-'))
  const folder = { id: 'library', dir, isCatalog: true }
  const gateCell = { users: 400, scale: 1 }
  const measured = goldenRunAt('zustand', gateCell, golden)?.counts
  if (measured === undefined) throw new Error('the golden counts have no zustand run at 400 x 1')
  const context: NoteContext = {
    technology: 'library',
    meta: { packages: ['library-core'], exceptions: ['no-input-memo'] },
    pinned: buildPinnedCounts('library', golden.scenario, [{ ...gateCell, counts: measured }]),
    golden,
    versions: { 'library-core': '1.0.0' },
  }
  const names = Object.keys(measured.recomputes) as (keyof typeof measured.recomputes)[]
  const grouped = (value: number) => value.toLocaleString('en-US')
  const totalLine = `- Total: ${names.map((name) => grouped(measured.recomputes[name].actual)).join(' + ')} = ${grouped(measured.totals.recomputes)}`
  const complete = [
    '# Derived values: Library',
    '',
    'Packages: `library-core@1.0.0`. Docs: <https://library.dev/v1>',
    '',
    '| Derived value | Computed with | Kept stable by | Docs |',
    '| --- | --- | --- | --- |',
    ...names.map(
      (name) => `| \`${name}\` | select | shallow | [select](https://library.dev/v1/select) |`,
    ),
    '',
    '## Exceptions',
    '',
    'no-input-memo: the library exports no input memoization.',
    '',
    '## Expected recompute profile at 400 users, scale 1',
    '',
    ...names.map((name) => {
      const { actual, reference } = measured.recomputes[name]
      return `- \`${name}\`: ${grouped(actual - 2)} board events + 2 renders of the\n  \`${name}\` reader = ${grouped(actual)} (reference ${reference})`
    }),
    totalLine,
    '',
    '## Checklist',
    '',
    '- Memoization tool: none.',
    '',
  ].join('\n')

  afterAll(() => rmSync(dir, { recursive: true }))

  function noteFailure(text: string | null, change: Partial<NoteContext> = {}) {
    if (text === null) rmSync(join(dir, 'derived-values.md'), { force: true })
    else writeFileSync(join(dir, 'derived-values.md'), text)
    return checkNote(folder, { ...context, ...change })
  }

  it('passes a complete note', () => {
    expect(noteFailure(complete)).toBeNull()
  })

  it('reads the count after the last equals sign in any common digit grouping', () => {
    expect(readCount('2 × 9,066 + 2 × 702 = 10,470 (reference 3,741)')).toBe(10_470)
    expect(readCount('a = b = 95788')).toBe(95_788)
    expect(readCount('8,248 score + 120 presence = 8 368')).toBe(8368)
    expect(readCount('no result')).toBeNull()
    expect(profileLines(complete.split('\n'))).toHaveLength(names.length + 1)
  })

  it.each([
    ['- `a`: 2 × 9,066 + 2 × (1,653 grid + 702 stats renders) = 22,842', [22_842]],
    ['- `a`: 2 x 3 - 1 − 1 events under the followed-only filter = 4', [4]],
    ['- `a`: 9,066 board events (all of them) = 18,132 − 9,066 = 9,066', [9066, 9066]],
    ['- `a`: [select](https://library.dev/v1.2) `derive.v2` 5 events = 5', [5]],
  ])('evaluates the arithmetic of %s', (line, values) => {
    expect(arithmeticOf(line).map((each) => ('value' in each ? each.value : each))).toEqual(values)
  })

  it('counts the operands of each part, so a restated count stands out', () => {
    expect(arithmeticOf('- `a`: 51,388 = 51,388')).toEqual([{ value: 51_388, operands: 1 }])
    expect(arithmeticOf('- `a`: 9,066 + 2 × 57 = 9,180 = 9,180')).toEqual([
      { value: 9180, operands: 3 },
      { value: 9180, operands: 1 },
    ])
  })

  it.each([
    ['- Total: = 121,482', 'it has no arithmetic left of "="'],
    ['- `a`: = 9,180', 'it has no arithmetic left of "="'],
    ['- `a`: 16 events (6 filter, 5 sort) = 16', 'an operator is missing before ('],
    ['- `a`: (2 + 3 = 5', 'a parenthesis is not closed'],
    ['- `a`: 2 + 3) = 5', 'a closing parenthesis has no opening one'],
    ['- `a`: 2 + = 2', 'an operator has no number after it'],
  ])('rejects the arithmetic of %s', (line, problem) => {
    expect(arithmeticOf(line)).toEqual([{ problem }])
  })

  it.each([
    ['a missing note', null, /is missing/],
    ['a fill-in marker', `${complete}\n- topIds: [fill in]`, /still has a \[fill in\] marker/],
    [
      'another package version',
      complete.replace('library-core@1.0.0', 'library-core@0.9.0'),
      /Packages line/,
    ],
    [
      'a value row without a docs link',
      complete.replace(
        '| `topIds` | select | shallow | [select](https://library.dev/v1/select) |',
        '| `topIds` | select | shallow | the docs |',
      ),
      /no row for topIds/,
    ],
    ['a missing exception', complete.replace('no-input-memo:', ''), /declares no-input-memo/],
    [
      'no profile section',
      complete.replace('## Expected recompute profile', '## Profile'),
      /has no "## Expected/,
    ],
    [
      'a value line without a count',
      complete.replace('- `topIds`:', '- `topIds`: about ten thousand runs\n\n- other:'),
      /no line for topIds/,
    ],
    [
      'a value off the pinned count',
      complete
        .replace('9,178 board events', '9,179 board events')
        .replace('= 9,180 (reference 4230)', '= 9,181 (reference 4230)'),
      /topIds does not end in the count counts.json pins/,
    ],
    [
      'a value line without arithmetic',
      complete.replace('- `topIds`: 9,178 board events + 2 renders', '- `topIds`: runs'),
      /arithmetic for topIds does not compute: it has no arithmetic/,
    ],
    [
      'a value line whose arithmetic computes another count',
      complete.replace('9,178 board events', '9,177 board events'),
      /arithmetic for topIds computes 9,179, not the count/,
    ],
    [
      'a total whose arithmetic computes another count',
      complete.replace(totalLine, totalLine.replace('= 95,788', '= 195,788')),
      /arithmetic for Total computes 95,788/,
    ],
    [
      'a total that is not the sum of the value lines',
      complete.replace(totalLine, '- Total: 95,000 + 789 = 95,789'),
      /the total is not the sum of the value lines/,
    ],
    [
      'a value line that restates its count',
      complete.replace(/- `totalScore`: [^]*?= 25,694/, '- `totalScore`: 25,694 = 25,694'),
      /arithmetic for totalScore restates its count/,
    ],
    [
      'a restated count in the last part of a line',
      complete.replace('= 25,694 (reference', '= 25,694 = 25,694 (reference'),
      /arithmetic for totalScore restates its count/,
    ],
    [
      'a total that restates its count',
      complete.replace(totalLine, '- Total: 95,788 = 95,788'),
      /arithmetic for Total restates its count/,
    ],
    [
      'a second line for a value',
      complete.replace(totalLine, `- \`topIds\`: 7 = 9\n${totalLine}`),
      /the profile has a second line for topIds/,
    ],
    [
      'a line for an unknown value',
      complete.replace(totalLine, `- \`topIdz\`: 1 + 1 = 2\n${totalLine}`),
      /the profile has a line for topIdz, which is not a derived value/,
    ],
    [
      'a profile line without a value',
      complete.replace(totalLine, `- Leaderboard rows: 1 + 1 = 2\n${totalLine}`),
      /a profile line names no derived value/,
    ],
  ])('rejects %s', (_, text, message) => {
    expect(noteFailure(text)).toMatchObject({
      code: 'E-NOTE',
      message: expect.stringMatching(message),
    })
  })

  it('accepts a restated count only for the reference of the value or the delivered events', () => {
    const profile = (lines: readonly string[]) =>
      complete.replace(
        /(## Expected recompute profile at 400 users, scale 1\n\n)[^]*?(\n\n## Checklist)/,
        `$1${lines.join('\n')}$2`,
      )
    const restated = [
      '- `visibleIds`: 9,066 board events = 9,066',
      '- `visibleStats`: 11,614 board and app events = 11,614',
      '- `presenceCounts`: 8,248 score + 120 presence = 8,368',
      '- `totalScore`: 8,248 score + 120 presence = 8,368',
      '- `topIds`: 4,230 = 4,230',
      '- `followedOnline`: 9,066 board events = 9,066',
      '- `selectedDetails`: 57 = 57',
      '- Total: 9,066 + 11,614 + 8,368 + 8,368 + 4,230 + 9,066 + 57 = 50,769',
    ]
    expect(noteFailure(profile(restated), { pinned: null })).toBeNull()
    const junk = restated
      .with(4, '- `topIds`: 4,231 = 4,231')
      .with(7, restated[7]?.replace('4,230', '4,231').replace('50,769', '50,770') ?? '')
    expect(noteFailure(profile(junk), { pinned: null })).toMatchObject({
      code: 'E-NOTE',
      message: expect.stringMatching(/arithmetic for topIds restates its count/),
    })
  })

  it('compares with the golden row of the id before counts are pinned', () => {
    expect(noteFailure(complete, { technology: 'zustand', pinned: null })).toBeNull()
    expect(noteFailure(complete, { technology: 'reatom', pinned: null })).toMatchObject({
      code: 'E-NOTE',
      message: expect.stringContaining('the golden reatom row'),
    })
  })

  it('compares a technology without a recompute exception with the reference before counts are pinned', () => {
    expect(
      noteFailure(complete, { pinned: null, meta: { packages: ['library-core'] } }),
    ).toMatchObject({
      code: 'E-NOTE',
      message: expect.stringContaining('the reference recomputes'),
      expected: '8,384',
      actual: '22,842',
    })
  })

  describe('with library-timer', () => {
    const timerMeta = {
      packages: ['library-core'],
      exceptions: ['no-input-memo', 'library-timer'],
      timerMovedValues: ['selectedDetails'],
    }
    const timerSection = [
      '## Library timer',
      '',
      '`library-core` keeps an unused store subscribed for 1000 ms on its own `setTimeout`',
      '(`UNMOUNT_DELAY` in `library-core/lifecycle.js`), which moves `selectedDetails`.',
      '',
    ].join('\n')
    const withTimer = complete
      .replace('no-input-memo: the library', 'library-timer and no-input-memo: the library')
      .replace('## Expected recompute profile', `${timerSection}\n## Expected recompute profile`)

    it('accepts a note whose Library timer section names the timer and what it moves', () => {
      expect(noteFailure(withTimer, { meta: timerMeta })).toBeNull()
    })

    it('asks for the section when meta.ts declares library-timer', () => {
      const without = complete.replace(
        'no-input-memo: the library',
        'library-timer, no-input-memo:',
      )
      expect(noteFailure(without, { meta: timerMeta })).toMatchObject({
        code: 'E-NOTE',
        message: 'meta.ts declares library-timer, but the note has no "## Library timer" section',
      })
    })

    it('names what the section leaves out', () => {
      const vague = withTimer.replace(
        timerSection,
        '## Library timer\n\nThe library waits a while.\n',
      )
      expect(noteFailure(vague, { meta: timerMeta })).toMatchObject({
        code: 'E-NOTE',
        where: expect.stringMatching(/^derived-values\.md:\d+$/),
        message:
          'the ## Library timer section does not name the package, the timer as inline code (its export or source location), its delay (such as 1000 ms or 1 s)',
      })
    })

    it.each([
      ['another value', 'moves `topIds`', 'topIds'],
      ['one more value', 'moves `selectedDetails` and `visibleIds`', 'visibleIds, selectedDetails'],
      ['no value', 'moves the selected details', 'none'],
    ])('rejects a section that names %s than timerMovedValues', (_, moves, named) => {
      const other = withTimer.replace('moves `selectedDetails`', moves)
      expect(noteFailure(other, { meta: timerMeta })).toMatchObject({
        code: 'E-NOTE',
        message:
          'the ## Library timer section names other derived values than timerMovedValues in meta.ts',
        expected: 'selectedDetails',
        actual: named,
      })
    })

    it('compares the profile line of a moved value and the total with the golden row, not the pins', () => {
      const { selectedDetails } = measured.recomputes
      const drifted = {
        ...measured,
        totals: { ...measured.totals, recomputes: measured.totals.recomputes + 5 },
        recomputes: {
          ...measured.recomputes,
          selectedDetails: { ...selectedDetails, actual: selectedDetails.actual + 5 },
        },
      }
      const pinned = buildPinnedCounts('library', golden.scenario, [
        { ...gateCell, counts: drifted },
      ])
      expect(noteFailure(withTimer, { meta: timerMeta, pinned })).toBeNull()
      expect(noteFailure(withTimer, { meta: timerMeta, pinned, technology: 'zustand' })).toBeNull()
      expect(
        noteFailure(withTimer, { meta: timerMeta, pinned, technology: 'reatom' }),
      ).toMatchObject({
        code: 'E-NOTE',
        message: expect.stringMatching(
          /arithmetic for selectedDetails does not end in the count the golden reatom row has/,
        ),
      })
      expect(noteFailure(complete, { pinned })).toMatchObject({
        code: 'E-NOTE',
        message: expect.stringMatching(
          /arithmetic for selectedDetails does not end in the count counts.json pins/,
        ),
      })
    })
  })

  describe('with a gap section', () => {
    const gapSection = [
      '## Gate gap',
      '',
      'The count gate stops at step 6, so no counts are pinned; on `/runner/` the cells match.',
      '',
    ].join('\n')
    const withGap = complete.replace(
      '## Expected recompute profile',
      `${gapSection}\n## Expected recompute profile`,
    )
    const gapLine = withGap.split('\n').indexOf('## Gate gap') + 1

    it('accepts the gap while counts.json is missing', () => {
      expect(noteFailure(withGap, { pinned: null })).toBeNull()
    })

    it.each(['## Gate gap', '## Contract gap', '## Known gaps', '### Gate gap', '# Contract gap'])(
      'rejects %s once counts.json pins the counts',
      (heading) => {
        expect(noteFailure(withGap.replace('## Gate gap', heading))).toEqual({
          code: 'E-NOTE',
          where: `derived-values.md:${gapLine}`,
          message: `the note still reports a gap in "${heading}", but the count gate passes and counts.json pins the counts`,
          expected:
            'no gap section once the counts are pinned: delete it, or explain the idiom in the other sections',
          actual: heading,
        })
      },
    )

    it('reads the word gap only as a whole word in a section heading', () => {
      const prose = complete
        .replace('- Memoization tool: none.', '- Memoization tool: none; the gap is closed.')
        .replace('## Checklist', '## Checklist of the gapless port')
      expect(noteFailure(prose)).toBeNull()
    })
  })

  it('checks the arithmetic and the sum when nothing pins the profile yet', () => {
    expect(noteFailure(complete, { pinned: null })).toBeNull()
    const total = complete.replace(totalLine, '- Total: 95,000 + 789 = 95,789')
    expect(noteFailure(total, { pinned: null })).toMatchObject({
      code: 'E-NOTE',
      message: 'the total is not the sum of the value lines',
      expected: '95,788',
      actual: '95,789',
    })
    const junk = complete
      .replace('9,178 board events + 2 renders', '')
      .replace(totalLine, '- Total: = 121,482')
    expect(noteFailure(junk, { pinned: null })).toMatchObject({
      code: 'E-NOTE',
      message: expect.stringMatching(/does not compute/),
    })
  })
})
