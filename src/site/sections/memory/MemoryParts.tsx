import { LibraryName } from '../../palette/LibraryName.tsx'
import { DotBar } from '../../ui/DotBar.tsx'
import { ArrowLine } from '../blocks/ArrowLine.tsx'
import { missingLook } from '../blocks/blockLooks.ts'
import { noReadingText } from '../blocks/blockText.ts'
import { Unbroken } from '../blocks/Unbroken.tsx'
import type { ComponentCostRow, MemoryFormat } from './memoryCosts.ts'
import { figureShare, signedNumberText } from './memoryCosts.ts'
import type { FigureShown } from './memoryText.ts'
import { figureValue, rowDeviationTexts, steadyStepsText, stepPointText } from './memoryText.ts'

export const deviationLook = 'font-bold text-warn'

const deviationLineLook = `text-xs leading-5 ${deviationLook}`

const stepsLineLook = 'text-xs leading-5 text-ink-muted'

function GrowthVerdict({ row }: { row: ComponentCostRow }) {
  return row.isUneven ? <p className={deviationLineLook}>uneven growth</p> : null
}

function DeviationLines({ texts }: { texts: readonly string[] }) {
  return texts.map((text) => (
    <p key={text} className={deviationLineLook}>
      {text}
    </p>
  ))
}

function FigureText({ figure }: { figure: FigureShown }) {
  const look = figure.isMissing ? missingLook : figure.isNegative ? deviationLook : ''
  return <span className={look}>{figure.text}</span>
}

type StepsLineProps = {
  row: ComponentCostRow
  format: MemoryFormat
}

function StepsLine({ row, format }: StepsLineProps) {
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
            spoken: step.isOffLine ? `${number} KB off the fit` : undefined,
          },
        }
      })}
      missingText={noReadingText}
      pointText={stepPointText(row.steps)}
      className={stepsLineLook}
    />
  )
}

type LibraryHeapProps = {
  row: ComponentCostRow
  format: MemoryFormat
  figure: { largest: number; color: string } | null
}

export function LibraryHeap({ row, format, figure }: LibraryHeapProps) {
  return (
    <div className="space-y-1.25">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 sm:max-lg:justify-start">
        <LibraryName technology={row.technology} />
        {figure === null ? null : (
          <span>
            <FigureText figure={figureValue(row, format)} />
            <span className="sr-only"> per component</span>
          </span>
        )}
      </div>
      {figure === null ? null : (
        <DotBar
          share={figureShare(row.kilobytesPerComponent, figure.largest)}
          color={figure.color}
        />
      )}
      <StepsLine row={row} format={format} />
      <GrowthVerdict row={row} />
      <DeviationLines texts={rowDeviationTexts(row, format)} />
    </div>
  )
}
