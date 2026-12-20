import { LibraryName } from '../../palette/LibraryName.tsx'
import { shareOfLargest } from '../../ui/meterStyle.ts'
import { ArrowLine } from '../blocks/ArrowLine.tsx'
import { barLook, missingLook } from '../blocks/blockLooks.ts'
import { missingRunText, noReadingText } from '../blocks/blockText.ts'
import { ShareBar } from '../blocks/ShareBar.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import type { ComponentCostRow, HeapCell, MemoryFormat } from './memoryCosts.ts'
import { figureShare, signedNumberText } from './memoryCosts.ts'
import type { FigureShown } from './memoryText.ts'
import { figureValue, steadyStepsText, stepPointText } from './memoryText.ts'

export const deviationLook = 'font-bold text-warn'

const deviationLineLook = `text-xs leading-5 ${deviationLook}`

const stepsLineLook = 'text-xs leading-5 text-ink-muted'

export function GrowthVerdict({ row }: { row: ComponentCostRow }) {
  return row.isUneven ? <p className={deviationLineLook}>uneven growth</p> : null
}

export function DeviationLines({ texts }: { texts: readonly string[] }) {
  return texts.map((text) => (
    <p key={text} className={deviationLineLook}>
      {text}
    </p>
  ))
}

function cellMissingText(cell: HeapCell) {
  return cell.kind === 'no-run' ? missingRunText : noReadingText
}

function medianShare(cell: HeapCell, largestMedian: number) {
  return cell.kind === 'reading' ? shareOfLargest(cell.megabytes, largestMedian) : null
}

export function MedianText({ cell, format }: { cell: HeapCell; format: MemoryFormat }) {
  if (cell.kind !== 'reading') return <span className={missingLook}>{cellMissingText(cell)}</span>
  return <span>{format.megabytes.text(cell.megabytes)}</span>
}

type MedianBarProps = {
  cell: HeapCell
  largestMedian: number
  color: string
}

export function MedianBar({ cell, largestMedian, color }: MedianBarProps) {
  return (
    <ShareBar
      share={medianShare(cell, largestMedian)}
      color={color}
      className={barLook}
      showsAnyValue
    />
  )
}

type HeapScaleCellProps = MedianBarProps & {
  deviations: readonly string[]
  format: MemoryFormat
}

export function HeapScaleCell({
  cell,
  largestMedian,
  color,
  deviations,
  format,
}: HeapScaleCellProps) {
  return (
    <>
      <p className="text-sm">
        <MedianText cell={cell} format={format} />
      </p>
      <MedianBar cell={cell} largestMedian={largestMedian} color={color} />
      <DeviationLines texts={deviations} />
    </>
  )
}

export function FigureText({ figure }: { figure: FigureShown }) {
  const look = figure.isMissing ? missingLook : figure.isNegative ? deviationLook : ''
  return <span className={look}>{figure.text}</span>
}

type FigureBarProps = {
  row: ComponentCostRow
  largestFigure: number
  color: string
}

export function FigureBar({ row, largestFigure, color }: FigureBarProps) {
  return (
    <ShareBar
      share={figureShare(row.kilobytesPerComponent, largestFigure)}
      color={color}
      className={barLook}
      showsAnyValue
    />
  )
}

type StepsLineProps = {
  row: ComponentCostRow
  format: MemoryFormat
}

export function StepsLine({ row, format }: StepsLineProps) {
  if (row.steps.length === 0) return null
  if (!row.isUneven) {
    const { lead, value } = steadyStepsText(row.steps, format.kilobytes)
    return (
      <p className={stepsLineLook}>
        {lead} <Unbroken>{value}</Unbroken>
      </p>
    )
  }
  return (
    <ArrowLine
      lead={<span>steps</span>}
      parts={row.steps.map((step) => {
        const number = signedNumberText(step.kilobytesPerComponent, format.kilobytes.digits)
        return {
          scale: step.to,
          value: {
            number,
            unit: 'KB',
            look: step.isOffLine ? deviationLook : undefined,
            spoken: step.isOffLine ? `${number} KB off the line` : undefined,
          },
        }
      })}
      missingText={noReadingText}
      pointText={stepPointText(row.steps)}
      className={stepsLineLook}
    />
  )
}

export function FigureHeadline({ row, format }: { row: ComponentCostRow; format: MemoryFormat }) {
  return (
    <>
      <FigureText figure={figureValue(row, format)} />
      <span className="sr-only"> per component</span>
    </>
  )
}

type LibraryFigureCellProps = FigureBarProps & {
  format: MemoryFormat
}

export function LibraryFigureCell({ row, largestFigure, color, format }: LibraryFigureCellProps) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="min-w-0">
          <LibraryName technology={row.technology} />
        </span>
        <span>
          <FigureHeadline row={row} format={format} />
        </span>
      </div>
      <FigureBar row={row} largestFigure={largestFigure} color={color} />
      <StepsLine row={row} format={format} />
      <GrowthVerdict row={row} />
    </div>
  )
}

type HeapCardBodyProps = {
  row: ComponentCostRow
  format: MemoryFormat
  showsMedians: boolean
  deviations: readonly string[]
}

export function HeapCardBody({ row, format, showsMedians, deviations }: HeapCardBodyProps) {
  return (
    <div className="space-y-1">
      {showsMedians ? (
        <ArrowLine
          parts={row.cells.map((cell) => ({
            scale: cell.scale,
            value:
              cell.kind === 'reading'
                ? { number: signedNumberText(cell.megabytes, format.megabytes.digits), unit: 'MB' }
                : null,
            missingText: cellMissingText(cell),
          }))}
          missingText={noReadingText}
          className="text-sm"
        />
      ) : null}
      <StepsLine row={row} format={format} />
      <GrowthVerdict row={row} />
      <DeviationLines texts={deviations} />
    </div>
  )
}
