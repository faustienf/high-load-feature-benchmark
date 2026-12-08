import { componentKinds } from '../../../core/types.ts'
import type { ComponentKind } from '../../../core/types.ts'
import type { RenderCounts } from '../../../results/passTypes.ts'
import { DataTable } from '../../ui/DataTable.tsx'
import type { DataColumn } from '../../ui/DataTable.tsx'
import type { DetailsColumn } from './internalsData.ts'
import { componentLabels } from './internalsText.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { MarkGlyph } from './MarkGlyph.tsx'
import { countText } from '../../format/numberText.ts'

function RenderCell({ counts }: { counts: RenderCounts }) {
  const isWasted = counts.wastedRenders > 0
  return (
    <span className="inline-flex items-center justify-end gap-1">
      {countText(counts.renders)}
      <span className="text-ink-muted">/</span>
      {isWasted ? <MarkGlyph mark="over" /> : null}
      <span className={isWasted ? 'font-medium text-bad' : 'text-ink-muted'}>
        {countText(counts.wastedRenders)}
      </span>
      <span className="sr-only">wasted</span>
    </span>
  )
}

function renderColumns(columns: readonly DetailsColumn[]): DataColumn<ComponentKind>[] {
  return [
    { id: 'component', header: 'Component', cell: (kind) => componentLabels[kind] },
    ...columns.map((column): DataColumn<ComponentKind> => ({
      id: column.technology,
      technology: column.technology,
      header: <LibraryName technology={column.technology} />,
      align: 'end',
      cell: (kind) => <RenderCell counts={column.summary.renders[kind]} />,
    })),
  ]
}

type RendersByComponentProps = {
  columns: readonly DetailsColumn[]
  scale: number
}

export function RendersByComponent({ columns, scale }: RendersByComponentProps) {
  return (
    <DataTable
      caption={`Renders and wasted renders of each component at scale ${scale}`}
      columns={renderColumns(columns)}
      rows={componentKinds}
      rowKey={(kind) => kind}
    />
  )
}
