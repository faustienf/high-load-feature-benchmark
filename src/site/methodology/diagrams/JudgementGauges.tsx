import { Fragment } from 'react'
import type { Judgement, Reading } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { SeverityChip } from '../../palette/SeverityChip.tsx'
import { exactSeverity } from '../../format/severityText.ts'
import { amountFormatter } from '../../sections/heatmap/factorAmounts.ts'
import type { AmountFormat } from '../../sections/heatmap/factorAmounts.ts'
import type { ScaleUse } from '../../sections/heatmap/factorScales.ts'
import { isLimit, judgedUnitOf, limitLabelOf } from '../../sections/heatmap/factorScales.ts'
import { capitalized } from '../../format/caseText.ts'
import { Op } from '../prose.tsx'
import { blockCellsMask } from './diagramLooks.ts'
import { domainOf, litCellsClip, severityBands, shareOf } from './severityScale.ts'

function useOf(factor: CurrentFactor, judgement: Judgement): ScaleUse {
  return {
    role: isLimit(judgement) ? 'limit' : 'versusBest',
    scale: judgement.scale,
    unit: judgedUnitOf(factor, judgement),
  }
}

function labelOf(factor: CurrentFactor, judgement: Judgement, cpuSlowdown: number) {
  return isLimit(judgement) ? capitalized(limitLabelOf(factor, cpuSlowdown)) : 'Vs best'
}

type GaugeProps = {
  factor: CurrentFactor
  judgement: Judgement
  value: number
  isCounted: boolean
  cpuSlowdown: number
  formatValue: AmountFormat
  showsRatioWorking: boolean
}

function gaugeFormat(use: ScaleUse, judgement: Judgement, formatValue: AmountFormat) {
  if (isLimit(judgement)) return formatValue
  return amountFormatter(use.unit, [judgement.judgedValue])
}

type RatioWorkingProps = { value: number; best: number; formatValue: AmountFormat }

function RatioWorking({ value, best, formatValue }: RatioWorkingProps) {
  return (
    <span className="whitespace-nowrap">
      <Op>=</Op> {formatValue(value)} <Op>÷</Op> {formatValue(best)}
    </span>
  )
}

function Gauge({
  factor,
  judgement,
  value,
  isCounted,
  cpuSlowdown,
  formatValue,
  showsRatioWorking,
}: GaugeProps) {
  const use = useOf(factor, judgement)
  const format = gaugeFormat(use, judgement, formatValue)
  const share = shareOf(domainOf(use), judgement.judgedValue)
  return (
    <li className={`space-y-1 ${isCounted ? '' : 'text-ink-muted'}`}>
      <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
        <span className={isCounted ? 'font-bold' : ''}>
          {labelOf(factor, judgement, cpuSlowdown)}
        </span>
        <span className="ml-auto inline-flex flex-wrap items-center justify-end gap-x-1.5">
          {format(judgement.judgedValue)}
          {judgement.baseline === null || !showsRatioWorking ? null : (
            <RatioWorking value={value} best={judgement.baseline.value} formatValue={formatValue} />
          )}
          <span aria-hidden="true">→</span>
          <span className="sr-only">gives severity</span>
          <SeverityChip size="small" printed={exactSeverity(judgement.severity)} />
        </span>
      </p>
      <div aria-hidden="true" className="relative h-2.5 bg-canvas forced-color-adjust-none">
        <span className="absolute inset-0 bg-line" style={{ maskImage: blockCellsMask }} />
        <span
          className="absolute inset-0"
          style={{
            backgroundImage: severityBands(use),
            maskImage: blockCellsMask,
            clipPath: litCellsClip(share),
          }}
        />
        <span
          className="absolute -inset-y-1 w-1 -translate-x-1/2 bg-ink ring-2 ring-canvas"
          style={{ left: `${share * 100}%` }}
        />
      </div>
    </li>
  )
}

function judgementName(judgement: Judgement) {
  return isLimit(judgement) ? 'limit' : 'vs best'
}

function MilderLine({ reading }: { reading: Reading }) {
  const { counted, judgements } = reading
  if (counted === null || judgements.length < 2) return null
  const name = judgementName(counted)
  return (
    <p className="text-sm leading-7">
      <span aria-hidden="true">
        min(
        {judgements.map((judgement, index) => (
          <Fragment key={judgementName(judgement)}>
            {index === 0 ? null : ', '}
            <SeverityChip size="small" printed={exactSeverity(judgement.severity)} />
          </Fragment>
        ))}
        ) <Op>=</Op> <SeverityChip size="small" printed={exactSeverity(counted.severity)} />:{' '}
        <span className="font-bold whitespace-nowrap">{name}</span>
      </span>
      <span className="sr-only">
        The milder judgment counts: {name}, severity {exactSeverity(counted.severity)}.
      </span>
    </p>
  )
}

type JudgementGaugesProps = {
  factor: CurrentFactor
  reading: Reading
  cpuSlowdown: number
  formatValue: AmountFormat
  showsRatioWorking?: boolean
}

export function JudgementGauges({
  factor,
  reading,
  cpuSlowdown,
  formatValue,
  showsRatioWorking = false,
}: JudgementGaugesProps) {
  return (
    <div className="space-y-2">
      <ul className="space-y-2.5">
        {reading.judgements.map((judgement) => (
          <Gauge
            key={judgementName(judgement)}
            factor={factor}
            judgement={judgement}
            value={reading.value}
            isCounted={judgement === reading.counted}
            cpuSlowdown={cpuSlowdown}
            formatValue={formatValue}
            showsRatioWorking={showsRatioWorking}
          />
        ))}
      </ul>
      <MilderLine reading={reading} />
    </div>
  )
}
