import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { countText } from '../../format/numberText.ts'
import type { Palette } from '../../palette/palette.ts'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import { noteLook } from '../blocks/blockLooks.ts'
import {
  captionScalesText,
  namedScalesText,
  scalePathText,
  scaleRangeText,
} from '../blocks/blockText.ts'
import { DotBarKeyMark, StripKeyMark } from '../blocks/DotStrip.tsx'
import { cardsOnlyLook, Legend, LegendItem, LegendSample } from '../blocks/Legend.tsx'
import type { StripAxis } from '../blocks/stripAxis.ts'
import { stripAxisText } from '../blocks/stripAxis.ts'
import { StripList } from '../blocks/StripList.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { ComponentCostRow, GridAtCpu, MemoryConditions, MemoryFormat } from './memoryCosts.ts'
import {
  componentCostRowsOf,
  componentsPerScaleStepText,
  heapAxisOf,
  heapStripCellsOf,
  kibibytesPerMebibyte,
  largestFigureOf,
  memoryFormatOf,
} from './memoryCosts.ts'
import { MemoryHowToRead } from './MemoryHowToRead.tsx'
import { deviationLook, LibraryHeap } from './MemoryParts.tsx'
import {
  componentCostNotes,
  growthElsewhereNotes,
  heapRowSpeech,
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

function axisSpeechOf({ startText, endText }: StripAxis) {
  return `strips: a linear scale from ${startText} to ${endText}`
}

type MemoryLegendProps = {
  grid: StatsByScale
  rows: readonly ComponentCostRow[]
  format: MemoryFormat
  largestFigure: number
  axis: StripAxis
}

const kibibytesPerMebibyteText = countText(kibibytesPerMebibyte)

function MemoryLegend({ grid, rows, format, largestFigure, axis }: MemoryLegendProps) {
  const isMultiScale = grid.scales.length > 1
  const largestFigureText = format.kilobytes.text(largestFigure)
  const lastScale = grid.scales.slice(-1)
  const earlierScales = grid.scales.slice(0, -1)
  const squareSpeech = `a square at ${namedScalesText(lastScale, grid.scales)}`
  return (
    <Legend>
      <LegendItem mark={<StripKeyMark points={grid.scales} growth="even" />}>
        <ReadAs
          text={
            isMultiScale
              ? `each strip: ticks at ${namedScalesText(earlierScales, grid.scales)}, then ${squareSpeech}`
              : `each strip: ${squareSpeech}`
          }
        >
          {scalePathText(grid.scales)}
        </ReadAs>
      </LegendItem>
      <LegendItem className={cardsOnlyLook}>
        <ReadAs text={axisSpeechOf(axis)}>{stripAxisText(axis)}</ReadAs>
      </LegendItem>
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
        <LegendItem mark={<DotBarKeyMark />}>
          <ReadAs text={`KB bar: KB per component divided by the largest, ${largestFigureText}`}>
            KB ÷ {largestFigureText}
          </ReadAs>
        </LegendItem>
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
  const axis = heapAxisOf(grid)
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
        largestFigure={largestFigure}
        axis={axis}
      />
      <StripList
        caption={caption}
        rows={rows}
        rowTechnology={({ technology }) => technology}
        nameHeader={isMultiScale ? <FigureColumnHeader scales={grid.scales} /> : 'Library'}
        ruler={{ startText: axis.startText, guides: axis.guides, speech: axisSpeechOf(axis) }}
        nameCell={(row) => (
          <LibraryHeap
            row={row}
            format={format}
            figure={
              isMultiScale ? { largest: largestFigure, color: colorOf(row.technology) } : null
            }
          />
        )}
        cells={(row) => heapStripCellsOf(row, format, axis)}
        speech={(row) => heapRowSpeech(row, format)}
        colorOf={colorOf}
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
