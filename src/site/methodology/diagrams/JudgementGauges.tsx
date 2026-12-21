import type { Judgement, Reading } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { SeverityChip } from '../../palette/SeverityChip.tsx'
import { exactSeverity } from '../../format/severityText.ts'
import { amountFormatter } from '../../sections/heatmap/factorAmounts.ts'
import type { AmountFormat } from '../../sections/heatmap/factorAmounts.ts'
import type { ScaleUse } from '../../sections/heatmap/factorScales.ts'
import { isLimit, judgedUnitOf, limitLabelOf } from '../../sections/heatmap/factorScales.ts'
import { capitalized } from '../../format/caseText.ts'
import { blockCellsMask } from './diagramLooks.ts'
import { domainOf, litCellsClip, shareOf, trackGradient } from './severityScale.ts'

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
  isCounted: boolean
  cpuSlowdown: number
  formatLimit?: AmountFormat
}

function gaugeFormat(use: ScaleUse, judgement: Judgement, formatLimit: AmountFormat | undefined) {
  if (formatLimit !== undefined && isLimit(judgement)) return formatLimit
  return amountFormatter(use.unit, [judgement.judgedValue])
}

function Gauge({ factor, judgement, isCounted, cpuSlowdown, formatLimit }: GaugeProps) {
  const use = useOf(factor, judgement)
  const format = gaugeFormat(use, judgement, formatLimit)
  const share = shareOf(domainOf(use), judgement.judgedValue)
  return (
    <li className={`space-y-1 ${isCounted ? '' : 'text-ink-muted'}`}>
      <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1.5">
          <span className={isCounted ? 'font-bold' : ''}>
            {labelOf(factor, judgement, cpuSlowdown)}
          </span>
          {isCounted ? (
            <span className="bg-select px-1 text-[0.6875rem] leading-4 font-bold text-select-ink">
              counts
            </span>
          ) : null}
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5">
          {format(judgement.judgedValue)}
          <span aria-hidden="true">→</span>
          <span className="sr-only">gives severity</span>
          <SeverityChip size="small" printed={exactSeverity(judgement.severity)} />
        </span>
      </p>
      <div aria-hidden="true" className="relative h-2.5">
        <span className="absolute inset-0 bg-line" style={{ maskImage: blockCellsMask }} />
        <span
          className="absolute inset-0"
          style={{
            backgroundImage: trackGradient(use),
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

type JudgementGaugesProps = {
  factor: CurrentFactor
  reading: Reading
  cpuSlowdown: number
  formatLimit?: AmountFormat
}

export function JudgementGauges({
  factor,
  reading,
  cpuSlowdown,
  formatLimit,
}: JudgementGaugesProps) {
  return (
    <ul className="space-y-2.5">
      {reading.judgements.map((judgement) => (
        <Gauge
          key={isLimit(judgement) ? 'limit' : 'versusBest'}
          factor={factor}
          judgement={judgement}
          isCounted={judgement === reading.counted}
          cpuSlowdown={cpuSlowdown}
          formatLimit={formatLimit}
        />
      ))}
    </ul>
  )
}
