import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { Judgement, Reading } from '../../../analysis/scoreboard.ts'
import { judgeReading } from '../../../analysis/scoreboard.ts'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { maxSeverity, severityOf } from '../../../analysis/severity.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { itemAt } from '../../../core/itemAt.ts'
import { SeverityChip } from '../../palette/SeverityChip.tsx'
import { exactSeverity } from '../../format/severityText.ts'
import {
  severityStep,
  severityStepFormat,
  stepExtraDigits,
  workingFormatOf,
} from '../../sections/heatmap/blockReadout.ts'
import { amountFormatter, ratioText } from '../../sections/heatmap/factorAmounts.ts'
import type { AmountFormat } from '../../sections/heatmap/factorAmounts.ts'
import { FactorTerm } from '../../sections/heatmap/FactorSymbol.tsx'
import type { ScaleUse } from '../../sections/heatmap/factorScales.ts'
import {
  factorScaleUses,
  isJudgedTwice,
  isLimit,
  judgedUnitOf,
  limitLabelOf,
  limitsGrowWithCpu,
  scaleLabelOf,
} from '../../sections/heatmap/factorScales.ts'
import { capitalized } from '../../format/caseText.ts'
import { factorLabels, lowerCaseFactor } from '../../sections/heatmap/factorText.ts'
import { Readout } from '../../ui/Readout.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { emulatedCpuSlowdown } from '../facts/harnessFacts.ts'
import { ChoiceChips } from './ChoiceChips.tsx'
import { JudgementGauges } from './JudgementGauges.tsx'
import { blockCellsMask } from './diagramLooks.ts'
import {
  bestDomainOf,
  domainOf,
  fromAxis,
  shareOf,
  sliderSteps,
  steppedByKey,
  stepOf,
  toAxis,
  trackGradient,
  valueAtStep,
} from './severityScale.ts'

const startingBestShare = 0.5

const cpuSlowdowns = [1, emulatedCpuSlowdown] as const

function primaryUseOf(factor: CurrentFactor, cpuSlowdown: number) {
  return itemAt(factorScaleUses(factor, cpuSlowdown), 0)
}

function startingStep(factor: CurrentFactor) {
  const use = primaryUseOf(factor, cpuSlowdowns[0])
  const domain = domainOf(use)
  const { anchors } = use.scale
  const middle = fromAxis(domain, (toAxis(domain, anchors[1]) + toAxis(domain, anchors[2])) / 2)
  return stepOf(domain, middle)
}

function startingBestStep(factor: CurrentFactor) {
  const domain = domainOf(primaryUseOf(factor, cpuSlowdowns[0]))
  const value = valueAtStep(domain, startingStep(factor))
  return stepOf(bestDomainOf(domain), value * startingBestShare)
}

function AnchorTicks({ use }: { use: ScaleUse }) {
  const domain = domainOf(use)
  const { anchors } = use.scale
  const format = amountFormatter(use.unit, anchors)
  return (
    <div aria-hidden="true" className="relative h-9 text-[0.6875rem] leading-4 text-ink-muted">
      {anchors.map((anchor, stop) => (
        <span
          key={anchor}
          className={`absolute flex -translate-x-1/2 flex-col items-center ${stop % 2 === 0 ? 'top-0' : 'top-4'}`}
          style={{ left: `${shareOf(domain, anchor) * 100}%` }}
        >
          <span className={`w-px bg-ink-muted ${stop % 2 === 0 ? 'h-1.5' : 'h-5.5'}`} />
          <span className="whitespace-nowrap">{format(anchor)}</span>
        </span>
      ))}
    </div>
  )
}

type Exploration = {
  severity: number
  lines: string[]
  reading: Reading | null
  format: AmountFormat
}

function judgementLine(
  factor: CurrentFactor,
  judgement: Judgement,
  cpuSlowdown: number,
  format: AmountFormat,
) {
  const { judgedValue, scale } = judgement
  if (!isLimit(judgement)) {
    const ratio = ratioText(judgedValue, stepExtraDigits(judgedValue, scale, '×'))
    return `Vs best ${ratio}: ${severityStep(judgedValue, scale, '×')}`
  }
  const step = severityStep(judgedValue, scale, judgedUnitOf(factor, judgement), format)
  return `${capitalized(limitLabelOf(factor, cpuSlowdown))}: ${step}`
}

function countedLine(reading: Reading) {
  if (reading.counted === null || reading.judgements.length < 2) return null
  const severities = reading.judgements.map((judgement) => exactSeverity(judgement.severity))
  const counted = isLimit(reading.counted) ? 'the limit counts' : 'vs best counts'
  return `Milder of ${severities.join(' and ')}: ${counted}`
}

function exploreTwoWay(
  factor: CurrentFactor,
  use: ScaleUse,
  value: number,
  best: number,
  cpuSlowdown: number,
): Exploration {
  const lowest = Math.min(best, value)
  const reading = judgeReading(
    scoringRules.factorRules[factor],
    {
      value,
      peer: { kind: 'fastest', technology: 'lowest', value: lowest },
      reference: null,
    },
    cpuSlowdown,
  )
  if (reading === null) {
    return { severity: 0, lines: [], reading: null, format: amountFormatter(use.unit, [value]) }
  }
  const format = workingFormatOf(factor, value, reading.judgements)
  const lines = reading.judgements.map((judgement) =>
    judgementLine(factor, judgement, cpuSlowdown, format),
  )
  const counted = countedLine(reading)
  return {
    severity: reading.severity ?? 0,
    lines: counted === null ? lines : [...lines, counted],
    reading,
    format,
  }
}

function exploreOneWay(use: ScaleUse, value: number): Exploration {
  const format = severityStepFormat(value, use.scale, use.unit)
  return {
    severity: severityOf(value, use.scale),
    lines: [severityStep(value, use.scale, use.unit, format)],
    reading: null,
    format,
  }
}

const sliderTrackLook =
  '[&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:bg-line-strong [&::-moz-range-track]:h-1 [&::-moz-range-track]:bg-line-strong'

const sliderThumbLook =
  '[&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-xs [&::-webkit-slider-thumb]:bg-ink [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-xs [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-ink'

type SliderProps = {
  step: number
  label: string
  valueText: string
  describedBy: string
  anchorSteps?: readonly number[]
  onStep: (step: number) => void
}

function Slider({ step, label, valueText, describedBy, anchorSteps = [], onStep }: SliderProps) {
  function stepByKey(event: KeyboardEvent<HTMLInputElement>) {
    const next = steppedByKey(step, event.key, event.shiftKey, anchorSteps)
    if (next === null) return
    event.preventDefault()
    onStep(next)
  }

  return (
    <input
      type="range"
      min={0}
      max={sliderSteps}
      step={1}
      value={step}
      onChange={(event) => onStep(Number(event.currentTarget.value))}
      onKeyDown={stepByKey}
      aria-label={label}
      aria-valuetext={valueText}
      aria-describedby={describedBy}
      className={`-mx-1.5 block h-11 w-[calc(100%+0.75rem)] cursor-pointer appearance-none bg-transparent ${sliderTrackLook} ${sliderThumbLook}`}
    />
  )
}

export function SeverityExplorer() {
  const [factor, setFactor] = useState<CurrentFactor>('eventTime')
  const [step, setStep] = useState(() => startingStep('eventTime'))
  const [bestStep, setBestStep] = useState(() => startingBestStep('eventTime'))
  const [cpuSlowdown, setCpuSlowdown] = useState<number>(cpuSlowdowns[0])
  const readoutId = useId()
  const isTwoWay = isJudgedTwice(factor)
  const use = primaryUseOf(factor, cpuSlowdown)
  const domain = domainOf(use)
  const bestDomain = bestDomainOf(domain)
  const value = valueAtStep(domain, step)
  const best = valueAtStep(bestDomain, bestStep)
  const exploration = isTwoWay
    ? exploreTwoWay(factor, use, value, best, cpuSlowdown)
    : exploreOneWay(use, value)
  const { format } = exploration
  const valueText = format(value)
  const scaleLabel = scaleLabelOf(factor, use, cpuSlowdown)

  function chooseFactor(next: CurrentFactor) {
    setFactor(next)
    setStep(startingStep(next))
    setBestStep(startingBestStep(next))
  }

  return (
    <figure className="space-y-3">
      <ChoiceChips
        label="Factor"
        options={shownFactors.map((option) => ({
          value: option,
          label: <FactorTerm factor={option} />,
        }))}
        value={factor}
        onChange={chooseFactor}
      />
      {limitsGrowWithCpu(factor) ? (
        <Segmented
          label="CPU slowdown"
          prefix="CPU"
          options={cpuSlowdowns.map((slowdown) => ({ value: slowdown, label: `×${slowdown}` }))}
          value={cpuSlowdown}
          onChange={setCpuSlowdown}
        />
      ) : null}
      <div className="px-2">
        {scaleLabel === null ? null : (
          <p className="text-xs text-ink-muted first-letter:uppercase">{scaleLabel}</p>
        )}
        <div
          aria-hidden="true"
          className="h-3"
          style={{ backgroundImage: trackGradient(use), maskImage: blockCellsMask }}
        />
        <AnchorTicks use={use} />
        <Slider
          step={step}
          anchorSteps={use.scale.anchors.map((anchor) => stepOf(domain, anchor))}
          label={`${factorLabels[factor]} value`}
          valueText={`${valueText}, severity ${exactSeverity(exploration.severity)}`}
          describedBy={readoutId}
          onStep={setStep}
        />
        {isTwoWay ? (
          <label className="block text-xs text-ink-muted">
            <span>
              Best {lowerCaseFactor(factor)} in the block:{' '}
              <span className="font-bold whitespace-nowrap text-ink">
                {format(Math.min(best, value))}
              </span>
            </span>
            <Slider
              step={bestStep}
              label={`Best ${lowerCaseFactor(factor)} in the block`}
              valueText={format(Math.min(best, value))}
              describedBy={readoutId}
              onStep={setBestStep}
            />
          </label>
        ) : null}
      </div>
      <Readout id={readoutId} lines={isTwoWay ? 6 : 3} label="Severity of the chosen value">
        <p className="flex items-center gap-2">
          <SeverityChip size="main" printed={exactSeverity(exploration.severity)} />
          <span className="truncate">
            <span className="text-ink-muted">{factorLabels[factor]}</span> {valueText}
          </span>
        </p>
        {exploration.reading === null ? (
          exploration.lines.map((line) => (
            <p key={line} className="text-[0.8125rem] leading-6 break-words">
              {line}
            </p>
          ))
        ) : (
          <div className="mt-2">
            <JudgementGauges
              factor={factor}
              reading={exploration.reading}
              cpuSlowdown={cpuSlowdown}
              formatLimit={format}
            />
            <p className="sr-only">{exploration.lines.join('. ')}</p>
          </div>
        )}
      </Readout>
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        Drag the slider: the ticks are the five anchors, from 0 to {maxSeverity}; Shift with an
        arrow key jumps to the next one.{' '}
        {isTwoWay
          ? 'The second slider sets the block’s best value; the milder of the two judgments counts.'
          : null}
      </figcaption>
    </figure>
  )
}
