import { recomputeTotalsOf } from '../../../analysis/workPerEvent.ts'
import type { RecomputeTotals } from '../../../analysis/workPerEvent.ts'
import { derivedNames } from '../../../core/types.ts'
import type { DerivedName } from '../../../core/types.ts'
import { DataTable } from '../../ui/DataTable.tsx'
import type { DataColumn } from '../../ui/DataTable.tsx'
import type { DetailsColumn } from './internalsData.ts'
import { sharedValue } from './internalsData.ts'
import { derivedLabels } from './internalsText.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { MarkGlyph } from './MarkGlyph.tsx'
import { markOfCounts } from './marks.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import type { ReferenceRelation } from './workText.ts'
import { countText } from '../../format/numberText.ts'
import {
  extraPerEventText,
  relationText,
  relationToReference,
  totalRatioFormatOf,
} from './workText.ts'

type WorkRow = { kind: 'derived'; name: DerivedName } | { kind: 'total' }

const workRows: readonly WorkRow[] = [
  ...derivedNames.map((name): WorkRow => ({ kind: 'derived', name })),
  { kind: 'total' },
]

function rowKeyOf(row: WorkRow) {
  return row.kind === 'total' ? 'total' : row.name
}

type Counts = { actual: number; reference: number }

function countsOf(column: DetailsColumn, row: WorkRow): Counts {
  if (row.kind === 'total') return recomputeTotalsOf(column.summary)
  return column.summary.recomputes[row.name]
}

function CountWithReference({
  counts,
  showsReference,
}: {
  counts: Counts
  showsReference: boolean
}) {
  const isEqual = counts.actual === counts.reference
  const mark = markOfCounts(counts)
  return (
    <span className="flex items-center justify-end gap-1">
      {mark === null ? null : <MarkGlyph mark={mark} />}
      <span className={isEqual ? 'font-semibold text-ok' : undefined}>
        {countText(counts.actual)}
      </span>
      {isEqual ? <span className="sr-only"> equals the reference</span> : null}
      {showsReference ? (
        <span className="text-ink-muted"> / {countText(counts.reference)}</span>
      ) : null}
    </span>
  )
}

function relationTone(relation: ReferenceRelation) {
  if (relation.kind === 'equal') return 'text-ok'
  return relation.kind === 'ratio' && relation.isMultiple ? 'font-medium text-bad' : 'text-ink'
}

function TotalCell({
  totals,
  showsReference,
  ratioText,
}: {
  totals: RecomputeTotals
  showsReference: boolean
  ratioText: RatioFormat
}) {
  const relation = relationToReference(totals.actual, totals.reference)
  return (
    <>
      <CountWithReference counts={totals} showsReference={showsReference} />
      <span className={`block text-xs ${relationTone(relation)}`}>
        {relationText(relation, ratioText)}
      </span>
      <span className="block text-xs text-ink-muted">
        {extraPerEventText(totals.extraPerBoardEvent)}
      </span>
    </>
  )
}

function TotalHeader() {
  return (
    <>
      <span className="block font-semibold">Total</span>
      <span className="block text-xs font-normal text-ink-muted">against the reference</span>
      <span className="block text-xs font-normal text-ink-muted">extra per board event</span>
    </>
  )
}

function TotalSpacer() {
  return (
    <span aria-hidden="true" className="block text-xs">
      <span className="block">&nbsp;</span>
      <span className="block">&nbsp;</span>
    </span>
  )
}

function workColumns(
  columns: readonly DetailsColumn[],
  measuredColumns: readonly DetailsColumn[],
): DataColumn<WorkRow>[] {
  const referenceOf = (row: WorkRow) =>
    sharedValue(measuredColumns.map((column) => countsOf(column, row).reference))
  const hasSharedReference = workRows.some((row) => referenceOf(row) !== null)
  const ratioText = totalRatioFormatOf(measuredColumns)
  const referenceColumn: DataColumn<WorkRow> = {
    id: 'reference-counts',
    header: 'Reference',
    align: 'end',
    cell: (row) => {
      const reference = referenceOf(row)
      const text =
        reference === null ? (
          <span className="block text-ink-muted">varies</span>
        ) : (
          <span className="block">{countText(reference)}</span>
        )
      return row.kind === 'total' ? (
        <>
          {text}
          <TotalSpacer />
        </>
      ) : (
        text
      )
    },
  }
  return [
    {
      id: 'derived',
      header: 'Derived value',
      cell: (row) => (row.kind === 'total' ? <TotalHeader /> : derivedLabels[row.name]),
    },
    ...(hasSharedReference ? [referenceColumn] : []),
    ...columns.map((column): DataColumn<WorkRow> => ({
      id: column.technology,
      technology: column.technology,
      header: <LibraryName technology={column.technology} />,
      align: 'end',
      cell: (row) => {
        const showsReference = referenceOf(row) === null
        return row.kind === 'total' ? (
          <TotalCell
            totals={recomputeTotalsOf(column.summary)}
            showsReference={showsReference}
            ratioText={ratioText}
          />
        ) : (
          <CountWithReference counts={countsOf(column, row)} showsReference={showsReference} />
        )
      },
    })),
  ]
}

type WorkPerEventProps = {
  columns: readonly DetailsColumn[]
  measuredColumns: readonly DetailsColumn[]
  scale: number
}

export function WorkPerEvent({ columns, measuredColumns, scale }: WorkPerEventProps) {
  return (
    <DataTable
      caption={`Recomputes of each derived value at scale ${scale}, against the reference`}
      columns={workColumns(columns, measuredColumns)}
      rows={workRows}
      rowKey={rowKeyOf}
    />
  )
}
