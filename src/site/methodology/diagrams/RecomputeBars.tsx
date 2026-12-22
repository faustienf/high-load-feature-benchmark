import { Fragment, useState } from 'react'
import type { ReactNode } from 'react'
import { recomputeTotalsOf } from '../../../analysis/workPerEvent.ts'
import { derivedNames } from '../../../core/types.ts'
import type { DerivedName } from '../../../core/types.ts'
import type { ActualVsReference, RunSummary } from '../../../results/passTypes.ts'
import { findTechnologyMeta } from '../../../technologies/metas.ts'
import { passNameOf, ranEarlierPorts } from '../../data/legacyPass.ts'
import type { RecomputeMechanism } from '../../data/recomputeNotes.ts'
import {
  callsRatioText,
  extraBreakdowns,
  guardCallsOf,
  narrowedSelectEstimates,
  recomputeMechanisms,
} from '../../data/recomputeNotes.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import type { Palette } from '../../palette/palette.ts'
import {
  Legend,
  LegendItem,
  LegendReferenceMeter,
  LegendSample,
} from '../../sections/blocks/Legend.tsx'
import { Code } from '../../ui/Code.tsx'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { ReferenceMeterList, ReferenceMeterRow } from '../../ui/ReferenceMeterRow.tsx'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { LibraryPicker } from '../../ui/LibraryPicker.tsx'
import {
  countChangeText,
  highestRatioTechnologyOf,
  largestCountOf,
  printsDifference,
  recomputeRatioFormatOf,
  summaryOf,
} from '../data/recomputeCounts.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import { countText } from '../../format/numberText.ts'
import { countsOverReferenceText } from '../../format/referenceChange.ts'

const mechanismTexts: Readonly<Record<RecomputeMechanism, string>> = {
  tracked:
    'memoized, and they track what they read as they run, so a closed leaderboard or an unused filter costs nothing',
  fixedInputs:
    'memoized on fixed inputs: they rerun only when an input changes, so the top list is still called while the leaderboard is closed and returns an empty list',
  componentSelectors:
    'computed inside the selector of each component that shows them, and every selector runs on every store change; the docs compute derived values in selectors and offer no tool to memoize them on their inputs',
  querySelect:
    'computed in select and combine functions that rerun when a query they read changes; values that read one query match the reference count, values that combine several rerun more',
}

type Idiom = { api: ReactNode; note?: ReactNode }

const idioms: Readonly<Record<string, Idiom>> = {
  reatom: { api: 'computed atoms' },
  jotai: { api: 'derived atoms' },
  redux: { api: <Code>createSelector</Code> },
  nanostores: {
    api: 'computed stores',
    note: (
      <>
        Each user has its own details store, and the previous user’s stays mounted for 1 s after the
        selection moves, so <Code>selectedDetails</Code> recomputes for both.
      </>
    ),
  },
  zustand: {
    api: 'selectors in components',
    note: (
      <>
        Its <Code>useShallow</Code> keeps the output reference so components skip a re-render; the
        selector still runs.
      </>
    ),
  },
  xstate: {
    api: (
      <>
        <Code>useSelector</Code> over the snapshot
      </>
    ),
    note: (
      <>
        The <Code>compare</Code> function keeps the output reference so components skip a re-render;
        the selector still runs once per snapshot.
      </>
    ),
  },
  'tanstack-query': {
    api: (
      <>
        <Code>select</Code> and <Code>combine</Code>
      </>
    ),
  },
}

function reactRecheckNote(technology: string) {
  const calls = extraBreakdowns[technology]?.reactRechecks ?? 0
  if (calls === 0) return null
  return (
    <>
      Zustand 5’s <Code>useStore</Code> keeps no result per state, so a selector whose output
      changed runs twice more on the same state: during render and in the post-commit check of{' '}
      <Code>useSyncExternalStore</Code> (production build; {countText(calls)} calls,{' '}
      {callsRatioText(calls)}).
    </>
  )
}

function portGapNote(technology: string) {
  const estimate = narrowedSelectEstimates[technology]
  if (estimate === undefined) return null
  return (
    <>
      The port does not narrow <Code>select</Code> per query and computes <Code>visibleIds</Code> in
      two observers, so this count is an upper bound: with <Code>select</Code> per query it would be
      about {callsRatioText(estimate)} (an estimate by replaying the schedule, not measured).
    </>
  )
}

function guardNote(technology: string, summary: RunSummary) {
  const guard = guardCallsOf(technology, summary)
  if (guard === null) return null
  return (
    <>
      {countText(guard.closedLeaderboard)} of the {countText(guard.extra)} extra recomputes are{' '}
      <Code>topIds</Code> while the leaderboard is closed: an O(1) guard that returns an empty list.
    </>
  )
}

function legacyNotesOf(technology: string, summary: RunSummary) {
  const notes = [
    idioms[technology]?.note ?? null,
    reactRecheckNote(technology),
    portGapNote(technology),
    guardNote(technology, summary),
  ]
  return notes.filter((note) => note !== null)
}

type ExplanationProps = { technology: string; summary: RunSummary }

function LegacyPortExplanation({ technology, summary }: ExplanationProps) {
  const idiom = idioms[technology]
  const mechanism = recomputeMechanisms[technology]
  if (idiom === undefined || mechanism === undefined) return null
  return (
    <p className="max-w-[68ch] text-sm leading-6">
      <LibraryName technology={technology} /> · <span className="font-bold">{idiom.api}:</span>{' '}
      derived values are {mechanismTexts[mechanism]}.
      {legacyNotesOf(technology, summary).map((note, index) => (
        <Fragment key={index}> {note}</Fragment>
      ))}
    </p>
  )
}

function CurrentPortExplanation({ technology }: { technology: string }) {
  const notes = findTechnologyMeta(technology)?.notes
  if (notes === undefined) return null
  return (
    <p className="max-w-[68ch] text-sm leading-6">
      <LibraryName technology={technology} /> · {notes}
    </p>
  )
}

function isEqualCount({ actual, reference }: ActualVsReference) {
  return actual === reference
}

function countsOf(summary: RunSummary) {
  return derivedNames.map((name) => summary.recomputes[name])
}

type ChangeMarkProps = { counts: ActualVsReference; ratioText: RatioFormat }

function ChangeMark({ counts, ratioText }: ChangeMarkProps) {
  const text = countChangeText(counts, ratioText)
  if (!isEqualCount(counts)) return <span className="font-bold">{text}</span>
  return <ReadAs text="equal to the reference">{text}</ReadAs>
}

type RecomputeLegendProps = { showsEqualMark: boolean; showsDifference: boolean }

function RecomputeLegend({ showsEqualMark, showsDifference }: RecomputeLegendProps) {
  return (
    <Legend>
      <LegendItem mark="a / b">
        <ReadAs text="Counts: recomputes, then the reference count">recomputes / reference</ReadAs>
      </LegendItem>
      <LegendItem mark={<LegendSample>×n</LegendSample>}>
        <ReadAs text="Change: recomputes divided by the reference count">a ÷ b</ReadAs>
      </LegendItem>
      {showsDifference ? (
        <LegendItem mark={<LegendSample>+k</LegendSample>}>
          <ReadAs text="Small change: recomputes minus the reference count">a − b</ReadAs>
        </LegendItem>
      ) : null}
      <LegendItem mark={<LegendReferenceMeter />}>
        <ReadAs text="Bar: recomputes, with a tick at the reference count">
          recomputes, tick at reference
        </ReadAs>
      </LegendItem>
      {showsEqualMark ? (
        <LegendItem mark="=">
          <ReadAs text="Equal sign: no extra recompute">no extra recompute</ReadAs>
        </LegendItem>
      ) : null}
    </Legend>
  )
}

type RowProps = {
  name: DerivedName
  counts: ActualVsReference
  largest: number
  color: string
  ratioText: RatioFormat
}

function RecomputeRow({ name, counts, largest, color, ratioText }: RowProps) {
  return (
    <ReferenceMeterRow
      label={name}
      actual={counts.actual}
      reference={counts.reference}
      largest={largest}
      fill={color}
      changeText={<ChangeMark counts={counts} ratioText={ratioText} />}
    />
  )
}

type RecomputeBarsProps = { data: ScenarioData; palette: Palette; technologies: readonly string[] }

export function RecomputeBars({ data, palette, technologies }: RecomputeBarsProps) {
  const scale = data.scales[0] ?? 1
  const [technology, setTechnology] = useState(() =>
    highestRatioTechnologyOf(data, technologies, scale),
  )
  const summary = summaryOf(data, technology, scale)
  const largest = largestCountOf(data, technologies, scale)
  const ratioText = recomputeRatioFormatOf(data, scale)
  const color = palette.of(technology).color
  const totals = summary === null ? null : recomputeTotalsOf(summary)
  return (
    <figure className="space-y-3">
      <LibraryPicker
        label="Library"
        technologies={technologies}
        value={technology}
        onChange={setTechnology}
      />
      {summary === null || totals === null ? (
        <p className="text-sm text-ink-muted">This library has no counts here.</p>
      ) : (
        <>
          <RecomputeLegend
            showsEqualMark={countsOf(summary).some(isEqualCount)}
            showsDifference={[...countsOf(summary), totals].some(printsDifference)}
          />
          <ReferenceMeterList label="Recomputes per derived value next to the reference count">
            {derivedNames.map((name) => (
              <RecomputeRow
                key={name}
                name={name}
                counts={summary.recomputes[name]}
                largest={largest}
                color={color}
                ratioText={ratioText}
              />
            ))}
          </ReferenceMeterList>
          <p className="flex max-w-2xl flex-wrap justify-between gap-x-3 border-t border-line pt-2 text-sm leading-6">
            <span className="font-bold">All derived values</span>
            <span>
              <span className="text-ink-muted">{countsOverReferenceText(totals)}</span>{' '}
              {totals.ratio === null ? null : <ChangeMark counts={totals} ratioText={ratioText} />}
            </span>
          </p>
          {ranEarlierPorts(data.pass.id) ? (
            <LegacyPortExplanation technology={technology} summary={summary} />
          ) : (
            <CurrentPortExplanation technology={technology} />
          )}
        </>
      )}
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        Scale {scale}, CPU ×{data.scenario.cpuSlowdown}, {passNameOf(data.pass)}’s details run. The
        counts repeat exactly in every run that delivered every event.
      </figcaption>
    </figure>
  )
}
