import { blockSeconds, minTechnologiesForRatio } from '../../../analysis/scoreboard.ts'
import { ratioScale } from '../../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { maxSeverity } from '../../../analysis/severity.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import type { BlockReadout } from './blockReadout.ts'
import { ratioText } from './factorAmounts.ts'
import { factorMeaning, factorMethods } from './factorDetails.ts'
import { anchorsText, factorScaleUses, scaleLabelOf } from './factorScales.ts'
import { FactorSymbol } from './FactorSymbol.tsx'
import { factorLabels, factorSelectionScope } from './factorText.ts'
import { MethodLink } from '../MethodLink.tsx'

function ScalesText({ factor, cpuSlowdown }: { factor: CurrentFactor; cpuSlowdown: number }) {
  const uses = factorScaleUses(factor, cpuSlowdown)
  return uses.map((use, index) => {
    const label = scaleLabelOf(factor, use, cpuSlowdown)
    return (
      <span key={use.role}>
        {index === 0 ? null : '; '}
        {label === null ? null : <span className="text-ink-muted">{label}: </span>}
        {anchorsText(use)}
      </span>
    )
  })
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

type FormulaDetailsProps = {
  readout: BlockReadout
  factors: readonly CurrentFactor[]
  cpuSlowdown: number
}

const [firstRatio, , , , lastRatio] = ratioScale.anchors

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
            Every factor that is on gets a severity from 0 to {maxSeverity} by where its value falls
            between <MethodLink to="anchors">five anchors</MethodLink>: k + ln(v ÷ aₖ) ÷ ln(aₖ₊₁ ÷
            aₖ) on a log scale, k + (v − aₖ) ÷ (aₖ₊₁ − aₖ) on a linear one. Below the first anchor
            it is 0, from the last one {maxSeverity}.
          </p>
          <p>
            <MethodLink to="ratios">Ratios</MethodLink> compare with the fastest library at the same
            scale, hidden ones included, so the library filter never changes a color: up to{' '}
            {ratioText(firstRatio)} is fine, {ratioText(lastRatio)} or more is the worst.
            Main-thread load and UI latency are judged twice: against a fixed limit, and vs best,
            divided by the block’s best (lowest) value on the same ratio anchors. The milder of the
            two counts. Every comparison with other libraries needs at least{' '}
            {minTechnologiesForRatio} with a value at that scale or in that block: without them a
            ratio is left out, and load and latency count the limit alone. The UI latency limits
            grow with the CPU slowdown
            {cpuNote}. Lost events are the share of scheduled events not delivered by the deadline
            and count in every block of the scale.
          </p>
          <p>
            A block takes the worst severity of its factors, and{' '}
            <MethodLink to="score">a Score is the mean of its blocks</MethodLink> weighted by their
            seconds. {factorSelectionScope} Runs whose tab went to the background are hidden and do
            not count. Recomputes are not a factor: their cost already shows in event time, and the{' '}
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
