import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { maxSeverity } from '../../../analysis/severity.ts'
import { heatMarkVar } from '../../palette/heat.ts'
import { ScoreChip } from '../../palette/ScoreChip.tsx'
import { ScoreText } from '../../palette/ScoreText.tsx'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { BlockFace } from './BlockStrip.tsx'
import { emptyPipLook, samplePipLook, scoredPipLook, untimedPipLook } from './factorPipLooks.ts'
import { FactorSymbol } from './FactorSymbol.tsx'
import { factorLabels } from './factorText.ts'
import type { BlockFaceLook, LegendNeeds, ScoreSample } from './heatmapLook.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { WorstFactorFormula } from './WorstFactorFormula.tsx'

const swatchRowCount = 5

const swatchSeverities = Array.from({ length: maxSeverity + 1 }, (_, severity) => severity)

function Swatch({ look, severity }: BlockFaceLook) {
  return (
    <span aria-hidden="true" className="relative h-5 w-4 shrink-0 overflow-hidden">
      <BlockFace look={look} severity={severity} rowCount={swatchRowCount} />
    </span>
  )
}

function SeveritySwatches() {
  return (
    <>
      <span aria-hidden="true" className="inline-flex items-center gap-1.5">
        {swatchSeverities.map((severity) => (
          <span key={severity} className="inline-flex items-center gap-0.5">
            <Swatch look="solid" severity={severity} />
            <span className="text-[0.6875rem] leading-none">{severity}</span>
          </span>
        ))}
      </span>
      <span className="sr-only">
        : 0 is fine and {maxSeverity} is worst, and the worse a block, the taller its bar.
      </span>
    </>
  )
}

function ScoreKey({ sample }: { sample: ScoreSample }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      Score
      <span aria-hidden="true">
        <ScoreText score={sample.ofScale} className="text-sm" />
      </span>
      <span>
        <span className="sr-only">, in brackets: </span>this scale
      </span>
      {sample.ofEveryScale === null ? null : (
        <>
          <span aria-hidden="true" className="ml-1.5 inline-flex">
            <ScoreChip score={sample.ofEveryScale} size="small" />
          </span>
          <span>
            <span className="sr-only">, on a color: </span>every scale
          </span>
        </>
      )}
    </li>
  )
}

const dashSampleSeverities = [0, maxSeverity / 2, maxSeverity]

const dashText =
  'One dash per factor, in the color of that factor’s severity alone: its mean over the blocks of the scale, weighted by their seconds. In order:'

function DashFormula() {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="flex items-center gap-0.5">
        {dashSampleSeverities.map((severity) => (
          <span
            key={severity}
            className={scoredPipLook}
            style={{ backgroundColor: heatMarkVar(severity) }}
          />
        ))}
      </span>
      <span>
        <ReadAs text={dashText}>
          <Unbroken>
            <span className="hidden sm:inline">dash </span>= Σ(factor × seconds)
          </Unbroken>{' '}
          <Unbroken>÷ Σ seconds</Unbroken>
        </ReadAs>
      </span>
    </span>
  )
}

type HeatLegendProps = LegendNeeds & {
  factors: readonly CurrentFactor[]
  scoreSample: ScoreSample | null
}

export function HeatLegend({
  factors,
  scoreSample,
  hasEmpty,
  hasTimedOut,
  hasUntimed,
  hasOff,
}: HeatLegendProps) {
  return (
    <ul
      aria-label="Legend"
      className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted"
    >
      <li className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <WorstFactorFormula factors={factors} fit="ends" />
        <SeveritySwatches />
      </li>
      {scoreSample === null ? null : <ScoreKey sample={scoreSample} />}
      {hasEmpty ? (
        <li className="inline-flex items-center gap-1.5">
          <Swatch look="empty" severity={null} />
          No reading
        </li>
      ) : null}
      {hasTimedOut ? (
        <li className="inline-flex items-center gap-1.5">
          <Swatch look="timedOut" severity={null} />
          Timed out
        </li>
      ) : null}
      <li className="flex basis-full flex-wrap items-center gap-x-3 gap-y-1">
        <DashFormula />
        <span className="grid basis-full grid-cols-[repeat(3,auto)] justify-start gap-x-4 gap-y-1 sm:contents">
          {shownFactors.map((factor) => {
            const isOn = factors.includes(factor)
            return (
              <span key={factor} className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className={isOn ? samplePipLook : emptyPipLook} />
                <span aria-hidden="true" className="text-ink">
                  <FactorSymbol factor={factor} />
                </span>
                <span className="sr-only">
                  {factorLabels[factor]}
                  {isOn ? null : ', off'}
                </span>
              </span>
            )
          })}
        </span>
        {hasUntimed ? (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={untimedPipLook} />
            not timed: its events were lost
          </span>
        ) : null}
        {hasOff ? (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={emptyPipLook} />
            off in Color by
          </span>
        ) : null}
      </li>
    </ul>
  )
}
