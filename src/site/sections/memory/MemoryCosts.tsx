import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { countText } from '../../format/numberText.ts'
import type { Palette } from '../../palette/palette.ts'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import { noteLook } from '../blocks/blockLooks.ts'
import { captionScalesText, scaleRangeText, scaleSpanText } from '../blocks/blockText.ts'
import {
  cardsOnlyLook,
  Legend,
  LegendItem,
  LegendMeter,
  LegendSample,
  tableOnlyLook,
} from '../blocks/Legend.tsx'
import { ScaleCards } from '../blocks/ScaleCards.tsx'
import { ScaleTable, wideNameColumnRem } from '../blocks/ScaleTable.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type {
  ComponentCostRow,
  GridAtCpu,
  HeapCell,
  MemoryConditions,
  MemoryFormat,
} from './memoryCosts.ts'
import {
  componentCostRowsOf,
  componentsPerScaleStepText,
  kibibytesPerMebibyte,
  largestFigureOf,
  largestMedianOf,
  memoryFormatOf,
} from './memoryCosts.ts'
import { MemoryHowToRead } from './MemoryHowToRead.tsx'
import {
  deviationLook,
  FigureBar,
  FigureHeadline,
  HeapCardBody,
  HeapScaleCell,
  LibraryFigureCell,
  MedianBar,
  MedianText,
} from './MemoryParts.tsx'
import {
  cardDeviationTexts,
  cellDeviationTexts,
  componentCostNotes,
  growthElsewhereNotes,
  heapUnmeasuredNote,
} from './memoryText.ts'

const title = 'Heap per component'

function BlockLead({ scales }: { scales: readonly number[] }) {
  const [only] = scales
  if (scales.length === 1 && only !== undefined) {
    return (
      <>
        The <MethodLink to="retained-heap">retained heap</MethodLink> after mount at scale {only},
        as <MethodLink to="repeats">medians of the counted runs</MethodLink>.
      </>
    )
  }
  return (
    <>
      What each mounted app component adds to the{' '}
      <MethodLink to="retained-heap">retained heap</MethodLink>;{' '}
      <MethodLink to="repeats">medians of the counted runs</MethodLink>.
    </>
  )
}

function captionOf(scales: readonly number[]) {
  const scalesText = captionScalesText(scales)
  return scales.length > 1
    ? `KB per component per library, then the heap after mount ${scalesText}, in MB`
    : `Heap after mount per library ${scalesText}, in MB`
}

function FigureColumnHeader({ scales }: { scales: readonly number[] }) {
  return (
    <span className="flex items-end justify-between gap-3">
      <span>Library</span>
      <span className="text-right">
        per component
        <span className="block">
          fit over <Unbroken>{scaleRangeText(scales)}</Unbroken>
        </span>
      </span>
    </span>
  )
}

function cellAt(row: ComponentCostRow, scale: number): HeapCell {
  return row.cells.find((cell) => cell.scale === scale) ?? { scale, kind: 'no-run' }
}

function firstCellOf(row: ComponentCostRow): HeapCell {
  return row.cells[0] ?? { scale: 1, kind: 'no-run' }
}

type MemoryLegendProps = {
  grid: StatsByScale
  rows: readonly ComponentCostRow[]
  format: MemoryFormat
  largestMedian: number
  largestFigure: number
}

const kibibytesPerMebibyteText = countText(kibibytesPerMebibyte)

function MemoryLegend({ grid, rows, format, largestMedian, largestFigure }: MemoryLegendProps) {
  const isMultiScale = grid.scales.length > 1
  const largestFigureText = format.kilobytes.text(largestFigure)
  const largestMedianText = format.megabytes.text(largestMedian)
  return (
    <Legend>
      {isMultiScale ? (
        <LegendItem mark={<LegendSample>KB</LegendSample>}>
          <ReadAs
            text={`KB per component: the MB per scale of a line fitted through the medians, times ${kibibytesPerMebibyteText}, divided by the ${componentsPerScaleStepText} components a scale adds`}
          >
            fit MB per scale × {kibibytesPerMebibyteText} ÷ {componentsPerScaleStepText}
          </ReadAs>
        </LegendItem>
      ) : null}
      {isMultiScale && largestFigure > 0 ? (
        <LegendItem mark={<LegendMeter share={0.5} />}>
          <ReadAs text={`KB bar: KB per component divided by the largest, ${largestFigureText}`}>
            KB ÷ {largestFigureText}
          </ReadAs>
        </LegendItem>
      ) : null}
      <LegendItem className={isMultiScale ? tableOnlyLook : ''} mark={<LegendMeter share={0.5} />}>
        <ReadAs text={`MB bar: heap divided by the largest, ${largestMedianText}`}>
          MB ÷ {largestMedianText}
        </ReadAs>
      </LegendItem>
      {isMultiScale ? (
        <LegendItem className={cardsOnlyLook}>MB at {scaleSpanText(grid.scales)}</LegendItem>
      ) : null}
      {grid.scales.length > 2 ? (
        <LegendItem mark={<LegendSample>steps</LegendSample>}>
          <ReadAs text="steps: the MB added from one scale to the next, divided by the scales between, in KB per component like the fit">
            ΔMB ÷ Δscale → KB
          </ReadAs>
        </LegendItem>
      ) : null}
      {rows.some(({ isUneven }) => isUneven) ? (
        <LegendItem mark={<span className={deviationLook}>n</span>}>off the line</LegendItem>
      ) : null}
      <LegendItem>lower is better ↓</LegendItem>
    </Legend>
  )
}

type MemoryCostsProps = {
  grid: StatsByScale
  conditions: MemoryConditions
  otherGrids: readonly GridAtCpu[]
  visibleTechnologies: readonly string[]
  palette: Palette
}

export function MemoryCosts({
  grid,
  conditions,
  otherGrids,
  visibleTechnologies,
  palette,
}: MemoryCostsProps) {
  const nameOf = (technology: string) => palette.of(technology).label
  const colorOf = (technology: string) => palette.of(technology).color
  const format = memoryFormatOf(grid)
  const lead = <BlockLead scales={grid.scales} />
  const unmeasured = heapUnmeasuredNote(grid)
  if (unmeasured !== null) {
    return (
      <ResultsBlock title={title} lead={lead}>
        <p className={noteLook}>{unmeasured}</p>
        <MemoryHowToRead
          grid={grid}
          conditions={conditions}
          otherGrids={otherGrids}
          format={format}
          isMeasured={false}
        />
      </ResultsBlock>
    )
  }
  const isMultiScale = grid.scales.length > 1
  const rows = componentCostRowsOf(grid, visibleTechnologies)
  const largestMedian = largestMedianOf(grid)
  const largestFigure = largestFigureOf(grid)
  const notes = [
    ...componentCostNotes(grid, rows, visibleTechnologies, nameOf),
    ...growthElsewhereNotes(rows, otherGrids, nameOf),
  ]
  const caption = captionOf(grid.scales)
  return (
    <ResultsBlock title={title} lead={lead}>
      <MemoryLegend
        grid={grid}
        rows={rows}
        format={format}
        largestMedian={largestMedian}
        largestFigure={largestFigure}
      />
      <ScaleTable
        caption={caption}
        scales={grid.scales}
        rows={rows}
        rowKey={({ technology }) => technology}
        rowTechnology={({ technology }) => technology}
        nameHeader={isMultiScale ? <FigureColumnHeader scales={grid.scales} /> : 'Library'}
        nameWidthRem={isMultiScale ? wideNameColumnRem : undefined}
        nameCell={(row) =>
          isMultiScale ? (
            <LibraryFigureCell
              row={row}
              largestFigure={largestFigure}
              color={colorOf(row.technology)}
              format={format}
            />
          ) : (
            <LibraryName technology={row.technology} />
          )
        }
        scaleCell={(row, scale) => {
          const cell = cellAt(row, scale)
          return (
            <HeapScaleCell
              cell={cell}
              largestMedian={largestMedian}
              color={colorOf(row.technology)}
              deviations={cellDeviationTexts(cell, format)}
              format={format}
            />
          )
        }}
      />
      <ScaleCards
        caption={caption}
        rows={rows}
        rowKey={({ technology }) => technology}
        rowTechnology={({ technology }) => technology}
        name={(row) => <LibraryName technology={row.technology} />}
        headline={(row) =>
          isMultiScale ? (
            <FigureHeadline row={row} format={format} />
          ) : (
            <MedianText cell={firstCellOf(row)} format={format} />
          )
        }
        visual={(row) =>
          isMultiScale ? (
            <FigureBar row={row} largestFigure={largestFigure} color={colorOf(row.technology)} />
          ) : (
            <MedianBar
              cell={firstCellOf(row)}
              largestMedian={largestMedian}
              color={colorOf(row.technology)}
            />
          )
        }
        body={(row) => (
          <HeapCardBody
            row={row}
            format={format}
            showsMedians={isMultiScale}
            deviations={cardDeviationTexts(row, format)}
          />
        )}
      />
      {notes.length === 0 ? null : (
        <div className={noteLook}>
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <MemoryHowToRead
        grid={grid}
        conditions={conditions}
        otherGrids={otherGrids}
        format={format}
        isMeasured
      />
    </ResultsBlock>
  )
}
