import { Fragment } from 'react'
import { blockSeconds, minTechnologiesForRatio } from '../../../analysis/scoreboard.ts'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { maxSeverity } from '../../../analysis/severity.ts'
import { capitalized } from '../../format/caseText.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { heatChipAt } from '../../palette/heat.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import type { BlockReadout } from './blockReadout.ts'
import { factorMeaning, factorMethods } from './factorDetails.ts'
import type { ScaleUse } from './factorScales.ts'
import { anchorAmounts, anchorsSentence, factorScaleUses, scaleLabelOf } from './factorScales.ts'
import { FactorSymbol } from './FactorSymbol.tsx'
import { factorLabels, factorList, factorSelectionScope } from './factorText.ts'
import { MethodLink } from '../MethodLink.tsx'
import { WorstFactorFormula } from './WorstFactorFormula.tsx'

function AnchorChips({ use }: { use: ScaleUse }) {
  return (
    <>
      <span aria-hidden="true" className="inline-flex flex-wrap gap-0.5">
        {anchorAmounts(use).map((amount, severity) => (
          <span
            key={severity}
            className="grid h-5 place-items-center px-1 text-[0.6875rem] leading-none font-bold whitespace-nowrap"
            style={heatChipAt(severity)}
          >
            {amount}
          </span>
        ))}
      </span>
      <span className="sr-only">{anchorsSentence(use)}</span>
    </>
  )
}

function ScalesText({ factor, cpuSlowdown }: { factor: CurrentFactor; cpuSlowdown: number }) {
  const uses = factorScaleUses(factor, cpuSlowdown)
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
      {uses.map((use) => {
        const label = scaleLabelOf(factor, use, cpuSlowdown)
        return (
          <span key={use.role} className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
            {label === null ? null : <span className="text-xs text-ink-muted">{label}</span>}
            <AnchorChips use={use} />
          </span>
        )
      })}
    </span>
  )
}

function SelectedBlock({ readout }: { readout: BlockReadout }) {
  return (
    <section aria-label="The selected block, step by step" className="space-y-2">
      <p className="font-bold">{readout.title}</p>
      <dl className="space-y-1.5">
        {readout.working.map((working) => (
          <div key={working.factor}>
            <dt className="text-ink-muted">{working.label}</dt>
            {working.steps.map((step) => (
              <dd key={step} className="break-words">
                {step}
              </dd>
            ))}
          </div>
        ))}
      </dl>
      {readout.blockFormula === null ? null : (
        <p className="font-bold break-words">{readout.blockFormula}</p>
      )}
    </section>
  )
}

const judgedValues = [
  {
    comparison: 'fastest',
    shown: '×r = v ÷ fastest',
    spoken: 'the ratio to the fastest library at the same scale',
  },
  { comparison: 'limit', shown: 'v', spoken: 'the value itself' },
] as const

function JudgedStep({ factors }: { factors: readonly CurrentFactor[] }) {
  const comparisons = factors.map((factor) => scoringRules.factorRules[factor].comparison)
  const judged = judgedValues.filter(({ comparison }) => comparisons.includes(comparison))
  if (judged.length === 0) return <ReadAs text="From the severities, ">k </ReadAs>
  return (
    <ReadAs
      text={`${capitalized(judged.map(({ spoken }) => spoken).join(' or '))} becomes a severity; `}
    >
      <Unbroken>{judged.map(({ shown }) => shown).join(', or ')}</Unbroken>{' '}
      <Unbroken>→ k</Unbroken>{' '}
    </ReadAs>
  )
}

function ScorePipeline({ factors }: { factors: readonly CurrentFactor[] }) {
  return (
    <>
      <JudgedStep factors={factors} />
      <span aria-hidden="true">→&nbsp;</span>
      <WorstFactorFormula factors={factors} fit="ends" />
      <span className="sr-only">; the</span>{' '}
      <Unbroken>
        <span aria-hidden="true">→ </span>
        <MethodLink to="score">Score</MethodLink>
        <span aria-hidden="true"> = Σ(block × seconds)</span>
      </Unbroken>{' '}
      <ReadAs text="is the mean of the blocks weighted by their seconds.">
        <Unbroken>÷ Σ seconds</Unbroken>
      </ReadAs>
    </>
  )
}

const twiceJudgedFactors = shownFactors.filter(
  (factor) => scoringRules.factorRules[factor].comparison === 'lowerOfLimitAndBest',
)

function FactorNames({ factors }: { factors: readonly CurrentFactor[] }) {
  return (
    <ReadAs text={factorList(factors)}>
      {factors.map((factor, index) => (
        <Fragment key={factor}>
          {index === 0 ? null : ' and '}
          <FactorSymbol factor={factor} />
        </Fragment>
      ))}
    </ReadAs>
  )
}

type FormulaDetailsProps = {
  readout: BlockReadout
  factors: readonly CurrentFactor[]
  cpuSlowdown: number
}

export function FormulaDetails({ readout, factors, cpuSlowdown }: FormulaDetailsProps) {
  const cpuNote = cpuSlowdown === 1 ? '' : `, so here they are ×${cpuSlowdown}`
  return (
    <Disclosure look="boxed" summary="How the colors are computed">
      <div className="space-y-4 text-sm">
        {readout.working.length === 0 ? null : <SelectedBlock readout={readout} />}
        <div className="max-w-prose space-y-2 text-ink-muted">
          <p>
            Each block covers {blockSeconds} seconds of the details run of each library and scale:
            the run with the median board event time. Seconds after the schedule ends are left out.
          </p>
          <p>
            Every factor that is on gets a severity from 0 to {maxSeverity} by where its value v
            falls between <MethodLink to="anchors">five anchors</MethodLink>,{' '}
            <Unbroken>aₖ → k</Unbroken>: <Unbroken>k + ln(v ÷ aₖ) ÷ ln(aₖ₊₁ ÷ aₖ)</Unbroken> on a
            log scale, <Unbroken>k + (v − aₖ) ÷ (aₖ₊₁ − aₖ)</Unbroken> on a linear one;{' '}
            <Unbroken>v ≤ a₀ → 0</Unbroken>, <Unbroken>v ≥ a₄ → {maxSeverity}</Unbroken>.
          </p>
          <p>
            <ScorePipeline factors={factors} />
          </p>
          <p>
            <FactorNames factors={twiceJudgedFactors} /> take{' '}
            <ReadAs text="the milder severity of two, against a limit and against the block’s best (lowest) value.">
              <Unbroken>k = min(limit, ×r vs best)</Unbroken>, where{' '}
              <Unbroken>×r = v ÷ best</Unbroken>, the block’s lowest value.
            </ReadAs>{' '}
            <MethodLink to="ratios">Ratios</MethodLink> count hidden libraries too, so the library
            filter never changes a color, and need at least {minTechnologiesForRatio} libraries with
            a value at that scale or in that block: without them a ratio is left out, and load and
            latency count the limit alone. The UI latency limits grow with the CPU slowdown{cpuNote}
            .
          </p>
          <p>
            {factorSelectionScope} Runs whose tab went to the background are hidden and do not
            count. Recomputes are not a factor: their cost already shows in event time, and the{' '}
            {resultsSections.recomputes.title} section keeps them as a diagnostic.
          </p>
        </div>
        <ul className="space-y-2">
          {shownFactors.map((factor) => (
            <li key={factor} className={factors.includes(factor) ? undefined : 'opacity-60'}>
              <span aria-hidden="true" className="mr-1.5">
                <FactorSymbol factor={factor} />
              </span>
              <MethodLink to={factorMethods[factor]} className="font-bold">
                {factorLabels[factor]}
              </MethodLink>
              <span className="text-ink-muted">: {factorMeaning(factor)}. </span>
              <ScalesText factor={factor} cpuSlowdown={cpuSlowdown} />
            </li>
          ))}
        </ul>
      </div>
    </Disclosure>
  )
}
