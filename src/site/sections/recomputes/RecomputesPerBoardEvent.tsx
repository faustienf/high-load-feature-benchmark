import type { ActualVsReference, PassScenario, ResultsByScale } from '../../../results/passTypes.ts'
import { changeRatioFormatOf } from '../../data/recomputeSummaries.ts'
import { listText } from '../../format/listText.ts'
import { countText } from '../../format/numberText.ts'
import { countsOverReferenceText } from '../../format/referenceChange.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { Palette } from '../../palette/palette.ts'
import { Code } from '../../ui/Code.tsx'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { DotBar } from '../../ui/DotBar.tsx'
import { DotReferenceBar } from '../../ui/DotReferenceBar.tsx'
import { shareOfLargest } from '../../ui/shares.ts'
import { HowToRead } from '../HowToRead.tsx'
import { ArrowLine } from '../blocks/ArrowLine.tsx'
import type { ScaleColumns } from '../blocks/scaleDetails.ts'
import {
  everySummaryOf,
  hasRunsAt,
  runsOf,
  technologiesWithDetails,
} from '../blocks/scaleDetails.ts'
import { noteLook } from '../blocks/blockLooks.ts'
import {
  captionScalesText,
  derivedLabels,
  missingRunNotes,
  missingRunText,
  scaleRunText,
} from '../blocks/blockText.ts'
import { DotBarKeyMark, DotReferenceBarKeyMark, HollowSquareKeyMark } from '../blocks/DotStrip.tsx'
import { Legend, LegendItem, LegendSample } from '../blocks/Legend.tsx'
import { LostKey } from '../blocks/LostMark.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import type { RecomputeNote } from './recomputeNote.ts'
import { hasGuardNote, hasWorkedOutNote, recomputeNoteOf, workedOutText } from './recomputeNote.ts'
import { MemoizationLink, RecomputeNotes } from './RecomputeNotes.tsx'
import type {
  ChangeMark,
  ChangeSummary,
  ChangeTone,
  DerivedValue,
  DerivedValues,
  ScaleChange,
  ValueColumns,
  RecomputeRow,
} from './recomputesText.ts'
import {
  acrossScalesText,
  barScaleOf,
  changeSummaryOf,
  derivedValuesOf,
  everyScaleText,
  extraPerEventText,
  isLostEverywhere,
  largestBarOf,
  largestExtraOf,
  largestExtraText,
  libraryRecomputeRows,
  lostScalesOf,
  smallChangeBelow,
  steadySpreadBelow,
  valueBarOf,
  valueColumnsOf,
} from './recomputesText.ts'

const toneLooks: Readonly<Record<ChangeTone, string>> = {
  equal: '',
  fewer: 'font-bold text-warn',
  more: 'font-bold',
}

const notesRowsLook = 'lg:grid-rows-[auto_1fr]'

const labelCh = Math.max(...Object.values(derivedLabels).map((label) => label.length))

const percent = 100

const smallChangeText = `${smallChangeBelow * percent}%`

const steadySpreadText = `×${steadySpreadBelow}`

const valueRowLooks = {
  withCounts:
    'grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-2 gap-y-0.5 @min-[35rem]:grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] @min-[35rem]:gap-x-3',
  withoutCounts:
    'grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-2 gap-y-0.5 @min-[35rem]:grid-cols-[auto_minmax(0,1fr)_auto_auto] @min-[35rem]:gap-x-3',
}

const valueLabelLooks = {
  beside: 'col-start-1 row-start-1 max-w-[calc(100%+0.25rem)]',
  over: 'col-span-2 col-start-1 row-start-1 max-w-full @min-[35rem]:col-span-1',
}

const valueChangeLook =
  'col-start-2 row-start-1 justify-self-end text-right text-xs whitespace-nowrap @min-[35rem]:text-sm'

const valueExtraLook = 'col-start-3 row-start-1 justify-self-end text-right'

const valueBarLook = 'row-start-2 min-w-0 self-center py-1.25 @min-[35rem]:row-start-1'

const valueCellLooks = {
  withCounts: {
    bar: `${valueBarLook} col-start-1 @min-[35rem]:col-start-2`,
    counts:
      'col-span-2 col-start-2 row-start-2 justify-self-end text-right text-xs whitespace-nowrap @min-[35rem]:col-span-1 @min-[35rem]:col-start-3 @min-[35rem]:row-start-1 @min-[35rem]:text-sm',
    change: `${valueChangeLook} @min-[35rem]:col-start-4`,
    extra: `${valueExtraLook} @min-[35rem]:col-start-5`,
  },
  withoutCounts: {
    bar: `${valueBarLook} col-span-full @min-[35rem]:col-span-1 @min-[35rem]:col-start-2`,
    change: `${valueChangeLook} @min-[35rem]:col-start-3`,
    extra: `${valueExtraLook} @min-[35rem]:col-start-4`,
  },
}

const changesLineLook = 'col-span-full row-start-3 @min-[35rem]:col-[2/-1] @min-[35rem]:row-start-2'

function chWidth(ch: number) {
  return { width: `${ch}ch` }
}

function extraToneOf(extra: number | null): ChangeTone {
  if (extra === null || extra === 0) return 'equal'
  return extra < 0 ? 'fewer' : 'more'
}

function whereOf(row: RecomputeRow, change: ChangeSummary, isMultiScale: boolean) {
  if (!isMultiScale) return ''
  return ` ${change.isRange ? acrossScalesText(row) : everyScaleText(row)}`
}

type ChangeTextProps = {
  mark: ChangeMark
  spokenWhere?: string
}

function ChangeText({ mark, spokenWhere = '' }: ChangeTextProps) {
  return (
    <span className={toneLooks[mark.tone]}>
      <span aria-hidden="true">{mark.text}</span>
      <span className="sr-only">
        {mark.spoken}
        {spokenWhere}
      </span>
    </span>
  )
}

function CountsText({ counts }: { counts: ActualVsReference }) {
  return (
    <>
      <span aria-hidden="true">{countsOverReferenceText(counts)}</span>
      <span className="sr-only">
        {countText(counts.actual)} recomputes, reference count {countText(counts.reference)},
      </span>
    </>
  )
}

function TotalCountsText({ counts }: { counts: ActualVsReference }) {
  return (
    <span className="ml-auto text-xs leading-5 text-ink-muted">
      <span aria-hidden="true">
        <span className="whitespace-nowrap">{countText(counts.actual)} /</span>{' '}
        <span className="whitespace-nowrap">{countText(counts.reference)}</span>
      </span>
      <span className="sr-only">
        , {countText(counts.actual)} recomputes, reference count {countText(counts.reference)}
      </span>
    </span>
  )
}

type ChangeArrowsProps = {
  changes: readonly ScaleChange[]
  className?: string
}

function ChangeArrows({ changes, className }: ChangeArrowsProps) {
  const marks = changes.flatMap(({ mark }) => (mark === null ? [] : [mark]))
  const lastMark = marks.at(-1)
  const isAllCounts = marks.every((mark) => mark.isCount)
  return (
    <ArrowLine
      parts={changes.map(({ scale, mark }) => ({
        scale,
        value:
          mark === null
            ? null
            : {
                number: isAllCounts && mark !== lastMark ? mark.number : mark.text,
                unit: '',
                look: toneLooks[mark.tone],
                spoken: mark.spoken,
              },
      }))}
      missingText={missingRunText}
      className={className}
    />
  )
}

type ExtraTextProps = {
  extra: number | null
  className?: string
  widthCh?: number
}

function ExtraText({ extra, className = '', widthCh }: ExtraTextProps) {
  return (
    <span
      className={`whitespace-nowrap ${className}`}
      style={widthCh === undefined ? undefined : chWidth(widthCh)}
    >
      <span className="sr-only">, </span>
      <span className={toneLooks[extraToneOf(extra)]}>{extraPerEventText(extra)}</span>
      <span className="sr-only"> extra recomputes per board event</span>
    </span>
  )
}

type TotalLineProps = {
  row: RecomputeRow
  change: ChangeSummary
  isMultiScale: boolean
}

function TotalLine({ row, change, isMultiScale }: TotalLineProps) {
  if (change.mark === null) return <ChangeArrows changes={change.changes} />
  return (
    <p className="flex flex-wrap items-baseline justify-between gap-x-3">
      <span>
        <ChangeText mark={change.mark} />
        {whereOf(row, change, isMultiScale)}
      </span>
      {change.sameCounts === null ? null : <TotalCountsText counts={change.sameCounts} />}
    </p>
  )
}

function EqualTotalLine({ row, isMultiScale }: { row: RecomputeRow; isMultiScale: boolean }) {
  return (
    <p>
      <span aria-hidden="true">=</span>
      <span className="sr-only">Equal to the reference</span> in every value
      {isMultiScale ? ` ${everyScaleText(row)}` : ''}
    </p>
  )
}

type ValueLineProps = {
  value: DerivedValue
  isMultiScale: boolean
  largestBar: number
  color: string
  columns: ValueColumns
}

function ValueLine({ value, isMultiScale, largestBar, color, columns }: ValueLineProps) {
  const { row, change } = value
  const bar = valueBarOf(row)
  const hasCounts = columns.countsCh > 0
  const cells = hasCounts ? valueCellLooks.withCounts : valueCellLooks.withoutCounts
  return (
    <li className={hasCounts ? valueRowLooks.withCounts : valueRowLooks.withoutCounts}>
      <span
        className={change.mark === null ? valueLabelLooks.over : valueLabelLooks.beside}
        style={chWidth(labelCh)}
      >
        {row.label}
        <span className="sr-only">:</span>
      </span>
      {hasCounts ? (
        <span
          className={`${valueCellLooks.withCounts.counts} text-ink-muted`}
          style={chWidth(columns.countsCh)}
        >
          {change.sameCounts === null ? null : <CountsText counts={change.sameCounts} />}
        </span>
      ) : null}
      <span className={cells.change} style={chWidth(columns.changeCh)}>
        {change.mark === null ? null : (
          <ChangeText mark={change.mark} spokenWhere={whereOf(row, change, isMultiScale)} />
        )}
      </span>
      {change.mark === null ? (
        <ChangeArrows changes={change.changes} className={changesLineLook} />
      ) : null}
      <ExtraText extra={row.extra} className={cells.extra} widthCh={columns.extraCh} />
      {bar === null ? null : (
        <span className={cells.bar}>
          <DotReferenceBar
            share={shareOfLargest(bar.actual, largestBar)}
            referenceShare={shareOfLargest(bar.reference, largestBar)}
            color={color}
          />
        </span>
      )}
    </li>
  )
}

type MatchingLineProps = {
  values: readonly RecomputeRow[]
  spokenWhere: string
}

function MatchingLine({ values, spokenWhere }: MatchingLineProps) {
  return (
    <li className="text-pretty">
      <span aria-hidden="true">= </span>
      <span className="sr-only">Equal to the reference{spokenWhere}: </span>
      {listText(values.map(({ label }) => label))}
    </li>
  )
}

type ValueListProps = {
  row: RecomputeRow
  values: DerivedValues
  label: string
  isMultiScale: boolean
  largestBar: number
  color: string
  columns: ValueColumns
}

function ValueList({
  row,
  values,
  label,
  isMultiScale,
  largestBar,
  color,
  columns,
}: ValueListProps) {
  return (
    <ul
      aria-label={`Derived values of ${label}`}
      className="@container min-w-0 space-y-2 lg:col-start-2 lg:row-span-full"
    >
      {values.differing.map((value) => (
        <ValueLine
          key={value.row.key}
          value={value}
          isMultiScale={isMultiScale}
          largestBar={largestBar}
          color={color}
          columns={columns}
        />
      ))}
      {values.matching.length === 0 ? null : (
        <MatchingLine
          values={values.matching}
          spokenWhere={isMultiScale ? ` ${everyScaleText(row)}` : ''}
        />
      )}
    </ul>
  )
}

type RecomputeCardProps = {
  row: RecomputeRow
  total: ChangeSummary
  values: DerivedValues
  palette: Palette
  scales: readonly number[]
  largestExtra: number
  largestBar: number
  columns: ValueColumns
  note: RecomputeNote | null
  isLostEverywhere: boolean
}

function RecomputeCard({
  row,
  total,
  values,
  palette,
  scales,
  largestExtra,
  largestBar,
  columns,
  note,
  isLostEverywhere,
}: RecomputeCardProps) {
  const { technology, extra } = row
  const style = palette.of(technology)
  const hasValueLines = values.differing.length > 0
  const lostScales = isLostEverywhere ? [] : lostScalesOf(row)
  const isMultiScale = scales.length > 1
  return (
    <li
      data-tech={technology}
      className={`grid max-w-2xl min-w-0 gap-x-8 gap-y-3 text-sm lg:max-w-none lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[24rem_minmax(0,1fr)] ${note === null ? '' : notesRowsLook}`}
    >
      <div className="min-w-0 space-y-1.5">
        <div className="flex items-baseline justify-between gap-x-3 lg:justify-start">
          <span className="min-w-0">
            <LibraryName technology={technology} />
          </span>
          <ExtraText extra={extra} className="text-right" />
        </div>
        {hasValueLines || largestExtra > 0 ? (
          <DotBar
            share={shareOfLargest(Math.max(0, extra ?? 0), largestExtra)}
            color={style.color}
          />
        ) : null}
        {hasValueLines ? (
          <TotalLine row={row} change={total} isMultiScale={isMultiScale} />
        ) : (
          <EqualTotalLine row={row} isMultiScale={isMultiScale} />
        )}
        {lostScales.length === 0 ? null : (
          <LostKey color={style.color}>
            lost events{isMultiScale ? ` at ${scaleRunText(lostScales, scales)}` : ''}
          </LostKey>
        )}
      </div>
      {hasValueLines ? (
        <ValueList
          row={row}
          values={values}
          label={style.label}
          isMultiScale={isMultiScale}
          largestBar={largestBar}
          color={style.color}
          columns={columns}
        />
      ) : null}
      {note === null ? null : (
        <div className="min-w-0 lg:col-start-1">
          <RecomputeNotes note={note} />
        </div>
      )}
    </li>
  )
}

type RecomputesLegendProps = {
  barScale: number | null
  largestExtra: number
  hasCounts: boolean
  hasValueBars: boolean
  hasLostRun: boolean
}

function RecomputesLegend({
  barScale,
  largestExtra,
  hasCounts,
  hasValueBars,
  hasLostRun,
}: RecomputesLegendProps) {
  const largestText = largestExtraText(largestExtra)
  return (
    <Legend>
      {hasCounts ? (
        <LegendItem mark={<LegendSample>a / b</LegendSample>}>recomputes / reference</LegendItem>
      ) : null}
      <LegendItem mark={<LegendSample>+n</LegendSample>}>
        <ReadAs text="extra recomputes per board event: recomputes minus the reference count, summed and divided by the board events delivered">
          {hasCounts ? 'Σ(a − b)' : 'Σ(recomputes − reference)'} ÷ board events
        </ReadAs>
      </LegendItem>
      {largestExtra > 0 ? (
        <LegendItem mark={<DotBarKeyMark />}>
          <ReadAs
            text={`card bar: extra recomputes per board event divided by the largest, ${largestText}`}
          >
            +n ÷ {largestText}
          </ReadAs>
        </LegendItem>
      ) : null}
      <LegendItem mark={<LegendSample>×n</LegendSample>}>
        <ReadAs text="change: recomputes divided by the reference count">
          {hasCounts ? 'a ÷ b' : 'recomputes ÷ reference'}
        </ReadAs>
      </LegendItem>
      {hasValueBars ? (
        <LegendItem mark={<DotReferenceBarKeyMark />}>
          recomputes{barScale === null ? '' : ` at scale ${barScale}`}, tick at reference
        </LegendItem>
      ) : null}
      <LegendItem mark={<LegendSample>=</LegendSample>}>no extra recompute</LegendItem>
      {hasLostRun ? <LegendItem mark={<HollowSquareKeyMark />}>lost events</LegendItem> : null}
    </Legend>
  )
}

type RecomputesHowToReadProps = {
  isMultiScale: boolean
  noChangeText: string
  notes: readonly RecomputeNote[]
}

function RecomputesHowToRead({ isMultiScale, noChangeText, notes }: RecomputesHowToReadProps) {
  return (
    <HowToRead method="render-counting">
      <p>
        These are recomputes, not milliseconds, and a diagnostic, not part of the Score. Each
        derived value is counted in one run, the details run of its cell, next to its reference
        count: how many times the data it reads changed.
        {isMultiScale
          ? ' The board events are the same at every app scale; a scale adds only feature events, which no derived value reads. So a library that delivered every event makes the same recomputes at every scale, and a change that prints the same at every scale shows once.'
          : null}
      </p>
      <p>
        Each card compares one library with the others. Its headline is the extra recomputes per
        board event:
        {isMultiScale
          ? ' the extra recomputes of the library’s runs at every scale, divided by the board events those runs delivered, so a run that lost events weighs less.'
          : ' the extra recomputes of the library’s run, divided by the board events it delivered.'}{' '}
        Its bar is <Unbroken>+n ÷ the largest +n</Unbroken>, hidden libraries included; an empty bar
        means no extra recompute.
      </p>
      <p>
        Under the bar is the change,{' '}
        <ReadAs text="recomputes divided by the reference count">
          <Unbroken>×n = a ÷ b</Unbroken> (a recomputes, b the reference count)
        </ReadAs>
        . <ReadAs text="An equal sign">=</ReadAs> means no extra recompute; fewer recomputes than
        the reference print in amber. A small change,{' '}
        <ReadAs text={`under ${smallChangeText} of the reference count,`}>
          <Unbroken>|a − b| &lt; {smallChangeText} of b,</Unbroken>
        </ReadAs>{' '}
        prints as{' '}
        <ReadAs text="the difference in recomputes">
          <Unbroken>+k = a − b</Unbroken>
        </ReadAs>
        {isMultiScale
          ? ` when every change of its row is small; in a row with a bigger one, only a change that would read as ${noChangeText} does.`
          : '.'}{' '}
        {isMultiScale ? (
          <>
            A change that prints the same at every scale shows once, with{' '}
            <ReadAs text="its counts">
              <Unbroken>a / b</Unbroken>
            </ReadAs>{' '}
            beside it when they repeat too. Changes on one side of the reference print as a range,{' '}
            <ReadAs
              text={`from the smallest to the largest, when the largest is less than ${steadySpreadText} the smallest;`}
            >
              <Unbroken>×lo–×hi</Unbroken> or <Unbroken>+lo to +hi</Unbroken>, when{' '}
              <Unbroken>hi ÷ lo &lt; {steadySpreadText};</Unbroken>
            </ReadAs>{' '}
            any other row reads from the first scale to the last.
          </>
        ) : (
          <>
            The counts,{' '}
            <ReadAs text="recomputes and reference count,">
              <Unbroken>a / b,</Unbroken>
            </ReadAs>{' '}
            follow it.
          </>
        )}{' '}
        A run that lost events, marked with a hollow square, has a smaller reference count, so{' '}
        <ReadAs text="its recomputes, its reference count and their difference">
          a, b and <Unbroken>a − b</Unbroken>
        </ReadAs>{' '}
        shrink together: compare its ratio or its extra recomputes per board event, not its counts.
      </p>
      <p>
        Each card then lists the library’s derived values that differ from the reference, the one
        with the most extra recomputes first. A value’s bar is its recomputes per board event
        {isMultiScale ? ' in the run at the first scale' : ''}, with a tick at its reference count
        per board event: gray up to the tick and in the library’s color past it, where the extra
        work is, and a run that lost events draws as long as one that delivered every event. Every
        value bar shares one scale, the largest figure of any library in this scenario; a value
        above its reference always reaches at least one dot past the tick. The last figure is the
        value’s own extra recomputes per board event; these add up to the card’s figure, give or
        take rounding. The values that match the reference share one line after =.
      </p>
      {hasGuardNote(notes) ? (
        <p>
          While the leaderboard is closed, this pass still counts each{' '}
          {derivedLabels.topIds.toLowerCase()} recompute, though it is an O(1) guard that returns an
          empty list.
        </p>
      ) : null}
      {hasWorkedOutNote(notes) ? (
        <p>
          The breakdowns under a card and the estimate with <Code>select</Code> per query are worked
          out from the schedule and the port source for {workedOutText}, not measured separately.
        </p>
      ) : null}
    </HowToRead>
  )
}

function barScaleNotes(
  cards: readonly { row: RecomputeRow; values: DerivedValues }[],
  scales: readonly number[],
  nameOf: (technology: string) => string,
) {
  const [firstScale] = scales
  return cards.flatMap(({ row, values }) => {
    const barScale = barScaleOf(row)
    if (values.differing.length === 0 || barScale === null || barScale === firstScale) return []
    return [
      `${nameOf(row.technology)}: value bars at scale ${barScale}, its first with a details run.`,
    ]
  })
}

type RecomputesPerBoardEventProps = {
  shown: readonly ScaleColumns[]
  measured: readonly ScaleColumns[]
  results: ResultsByScale
  scales: readonly number[]
  visibleTechnologies: readonly string[]
  technologies: readonly string[]
  palette: Palette
  passId: string
  scenario: Pick<PassScenario, 'userCount' | 'cpuSlowdown'>
}

export function RecomputesPerBoardEvent({
  shown,
  measured,
  results,
  scales,
  visibleTechnologies,
  technologies,
  palette,
  passId,
  scenario,
}: RecomputesPerBoardEventProps) {
  const nameOf = (technology: string) => palette.of(technology).label
  const ratioText = changeRatioFormatOf(everySummaryOf(measured))
  const largestExtra = largestExtraOf(measured, scales, technologies)
  const largestBar = largestBarOf(measured, scales, technologies)
  const columns = valueColumnsOf(measured, scales, technologies, ratioText)
  const isLostInEveryRun = isLostEverywhere(measured, scales, technologies)
  const rows = libraryRecomputeRows(
    shown,
    scales,
    technologiesWithDetails(shown, visibleTechnologies),
  )
  const cards = rows.map((row) => ({
    row,
    total: changeSummaryOf(row, ratioText),
    values: derivedValuesOf(row, ratioText),
    note: recomputeNoteOf(row.technology, row.runs, { passId, scenario }),
  }))
  const hasValueBars = cards.some(({ values }) => values.differing.length > 0)
  const hasCounts =
    columns.countsCh > 0 ||
    cards.some(({ total, values }) => total.sameCounts !== null && values.differing.length > 0)
  const recomputeNotes = cards.flatMap(({ note }) => (note === null ? [] : [note]))
  const notes = [
    ...missingRunNotes(
      visibleTechnologies.map((technology) => ({
        technology,
        runs: runsOf(shown, scales, technology),
      })),
      (scale, technology) => hasRunsAt(results, scale, technology),
      scales,
      nameOf,
    ),
    ...barScaleNotes(cards, scales, nameOf),
  ]
  return (
    <>
      <RecomputesLegend
        barScale={scales.length > 1 ? (scales[0] ?? null) : null}
        largestExtra={largestExtra}
        hasCounts={hasCounts}
        hasValueBars={hasValueBars}
        hasLostRun={!isLostInEveryRun && rows.some((row) => lostScalesOf(row).length > 0)}
      />
      {isLostInEveryRun ? (
        <LostKey>lost events in every library{scales.length > 1 ? ' at every scale' : ''}</LostKey>
      ) : null}
      <ul
        aria-label={`Recomputes of all derived values per library ${captionScalesText(scales)}, and extra recomputes per board event`}
        className="divide-y divide-line [&>li]:py-5 [&>li:first-child]:pt-0 [&>li:last-child]:pb-0"
      >
        {cards.map(({ row, total, values, note }) => (
          <RecomputeCard
            key={row.key}
            row={row}
            total={total}
            values={values}
            palette={palette}
            scales={scales}
            largestExtra={largestExtra}
            largestBar={largestBar}
            columns={columns}
            note={note}
            isLostEverywhere={isLostInEveryRun}
          />
        ))}
      </ul>
      <div className={noteLook}>
        {notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        <MemoizationLink />
      </div>
      <RecomputesHowToRead
        isMultiScale={scales.length > 1}
        noChangeText={ratioText(1)}
        notes={recomputeNotes}
      />
    </>
  )
}
