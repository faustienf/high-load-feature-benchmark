import type { ReactNode } from 'react'
import { formatValue } from '../../../analysis/formatValue.ts'
import type { ValueUnit } from '../../../analysis/formatValue.ts'
import { blockSeconds, fullDeliveryPercent } from '../../../analysis/scoreboard.ts'
import type { CurrentComparison, CurrentFactor } from '../../../analysis/scoringRules.ts'
import {
  limitScaleAt,
  loadLimits,
  lostEventLimits,
  ratioScale,
  scoringRules,
  uiLatencyLimits,
} from '../../../analysis/scoringRules.ts'
import type { FactorScale } from '../../../analysis/severity.ts'
import { maxSeverity, severityOf } from '../../../analysis/severity.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { SeverityChip } from '../../palette/SeverityChip.tsx'
import { Unbroken } from '../../sections/blocks/Unbroken.tsx'
import { severityStep } from '../../sections/heatmap/blockReadout.ts'
import { amountFormatter, ratioText } from '../../sections/heatmap/factorAmounts.ts'
import { factorScaleUses } from '../../sections/heatmap/factorScales.ts'
import { lowerCaseFactor } from '../../sections/heatmap/factorText.ts'
import { FactorSymbol } from '../../sections/heatmap/FactorSymbol.tsx'
import { PassFigure } from '../data/PassFigure.tsx'
import { everyCpu } from '../data/passData.ts'
import { AnchorTable } from '../diagrams/AnchorTable.tsx'
import { ScoreWalkthrough } from '../diagrams/ScoreWalkthrough.tsx'
import { SeverityExplorer } from '../diagrams/SeverityExplorer.tsx'
import { TwoJudgements } from '../diagrams/TwoJudgements.tsx'
import { Code } from '../../ui/Code.tsx'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { listText } from '../../format/listText.ts'
import { percentText } from '../../format/numberText.ts'
import { exactSeverity, severityText } from '../../format/severityText.ts'
import { defaultBlocks, emulatedCpuSlowdown, ratioNeedsLibraries } from '../facts/harnessFacts.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import {
  Bullets,
  Callout,
  FactorChip,
  FactorList,
  Formula,
  KeyFact,
  KeyFacts,
  MethodSection,
  Op,
  Prose,
  SubSection,
  Var,
} from '../prose.tsx'
import { unbrokenTerms } from '../unbrokenTerms.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { TextLink } from '../../ui/TextLink.tsx'

const anchors = methodologyAnchors

function firstAndLast({ anchors: [first, , , , last] }: FactorScale) {
  return { first, last }
}

const ratios = firstAndLast(ratioScale)

const farRatio = ratios.last * 10

const lostEvents = firstAndLast(lostEventLimits)

const baseLatency = firstAndLast(uiLatencyLimits)

const slowerLatency = firstAndLast(
  limitScaleAt({ scale: uiLatencyLimits, limitsGrowWithCpu: true }, emulatedCpuSlowdown),
)

function latencyText(milliseconds: number) {
  return formatValue(milliseconds, 'ms')
}

const linearScaleNames = shownFactors.flatMap((factor) =>
  factorScaleUses(factor, 1)
    .filter((use) => use.scale.interpolation === 'linear')
    .map(() => lowerCaseFactor(factor)),
)

const comparisonOrder = [
  'fastest',
  'lowerOfLimitAndBest',
  'limit',
] as const satisfies readonly CurrentComparison[]

type ShownComparison = (typeof comparisonOrder)[number]

function factorsComparedBy(comparison: ShownComparison) {
  return shownFactors.filter((factor) => scoringRules.factorRules[factor].comparison === comparison)
}

const comparisonTexts: Readonly<Record<ShownComparison, ReactNode>> = {
  fastest: (
    <>
      <ReadAs text="The ratio to the fastest library">
        <span className="whitespace-nowrap">
          ×r <Op>=</Op> v <Op>÷</Op> fastest
        </span>
      </ReadAs>{' '}
      at the scale, hidden libraries included, so filtering never changes a color. Needs{' '}
      {ratioNeedsLibraries} values.
    </>
  ),
  lowerOfLimitAndBest: (
    <>
      <span aria-hidden="true">
        <span className="whitespace-nowrap">min(limit, ×r vs best),</span>{' '}
        <span className="whitespace-nowrap">
          ×r <Op>=</Op> v <Op>÷</Op> block’s best.
        </span>
      </span>
      <span className="sr-only">
        The milder of two judgments counts: the limit, or the ratio to the block’s best value.
      </span>{' '}
      With under {ratioNeedsLibraries} values, the limit alone. UI latency limits grow with the{' '}
      <TextLink href={`#${anchors.cpuSlowdown}`}>CPU slowdown</TextLink>:{' '}
      <span className="whitespace-nowrap">
        {latencyText(baseLatency.first)}–{latencyText(baseLatency.last)} at ×1,
      </span>{' '}
      <span className="whitespace-nowrap">
        {latencyText(slowerLatency.first)}–{latencyText(slowerLatency.last)} at ×
        {emulatedCpuSlowdown}.
      </span>
    </>
  ),
  limit: (
    <>
      <FactorSymbol factor="lostEvents" /> <Op>=</Op> {percentText(fullDeliveryPercent)} <Op>−</Op>{' '}
      <span className="whitespace-nowrap">
        median(<TextLink href={`#${anchors.deliveredShare}`}>delivered ÷ scheduled</TextLink>)
      </span>
      , one value per scale in every block: {percentText(lostEvents.first)}&nbsp;→&nbsp;0,{' '}
      {percentText(lostEvents.last)}&nbsp;→&nbsp;{maxSeverity}.
    </>
  ),
}

const workedRatio = 3

const workedLoad = 65

type ScaledValue = { value: number; scale: FactorScale }

function WorkedSeverity({ value, scale, unit }: ScaledValue & { unit: ValueUnit }) {
  const amount = amountFormatter(unit, [value])(value)
  return (
    <span className="block text-xs leading-5 text-ink-muted">
      <ReadAs text={`${amount} gives severity ${exactSeverity(severityOf(value, scale))}`}>
        {amount} →&nbsp;{unbrokenTerms(severityStep(value, scale, unit))}
      </ReadAs>
    </span>
  )
}

function SaturatedAt({ value, scale }: ScaledValue) {
  return (
    <Unbroken>
      <Op>→</Op> <SeverityChip size="small" printed={severityText(severityOf(value, scale))} />
    </Unbroken>
  )
}

const saturationText = `It saturates: ${ratioText(ratios.last)} the fastest scores ${maxSeverity}, and so does ${ratioText(farRatio)}; losing ${percentText(lostEvents.last)} scores ${maxSeverity}, and so does losing ${percentText(fullDeliveryPercent)}.`

function FactorChips({ factors }: { factors: readonly CurrentFactor[] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {factors.map((factor) => (
        <FactorChip
          key={factor}
          factor={factor}
          isOn={scoringRules.defaultFactors.includes(factor)}
        />
      ))}
    </span>
  )
}

export function SeveritySection() {
  return (
    <MethodSection
      section={methodologySections.severity}
      takeaway={`Every ${blockSeconds}-second block gets a severity from 0 (fine) to ${maxSeverity} (worst) for each factor; the worst factor sets the block, and the Score is the mean over all blocks. Lower is better.`}
    >
      <SubSection id={anchors.blocks} title="Blocks and factors">
        <Prose>
          <p>
            Each cell’s <TextLink href={`#${anchors.detailsRun}`}>details run</TextLink> is cut into{' '}
            {defaultBlocks.blockCount} blocks of {blockSeconds} s; catch-up seconds are left out.
            One factor selection (<Code>?factors=</Code> or the Color by chips) drives the Scores of{' '}
            {resultsSections.glance.title}, the {resultsSections.heatmap.title} and{' '}
            {resultsSections.factorProfile.title}.
          </p>
        </Prose>
        <div id={anchors.factors} className="space-y-1.5">
          <FactorChips factors={shownFactors} />
          <p className="text-xs text-ink-muted">
            All {scoringRules.factors.length} are on by default.{' '}
            <TextLink href={`#${anchors.recomputes}`}>Recomputes</TextLink> are not a factor.
          </p>
        </div>
      </SubSection>

      <SubSection id={anchors.anchors} title="Anchors">
        <AnchorTable />
        <div className="grid max-w-3xl gap-2 md:grid-cols-2">
          <Formula label="Log scale: times and ratios">
            <ReadAs text="Severity k at anchor k, plus the share of the way to the next anchor, in logarithms.">
              <Var>k</Var> <Op>+</Op> ln(<Var>v</Var> <Op>÷</Op> aₖ) <Op>÷</Op> ln(aₖ₊₁ <Op>÷</Op>{' '}
              aₖ)
            </ReadAs>
            <WorkedSeverity value={workedRatio} scale={ratioScale} unit="×" />
          </Formula>
          <Formula label={`Linear: ${listText(linearScaleNames)}`}>
            <ReadAs text="Severity k at anchor k, plus the share of the way to the next anchor.">
              <Var>k</Var> <Op>+</Op> (<Var>v</Var> <Op>−</Op> aₖ) <Op>÷</Op> (aₖ₊₁ <Op>−</Op> aₖ)
            </ReadAs>
            <WorkedSeverity value={workedLoad} scale={loadLimits} unit="%" />
          </Formula>
        </div>
        <SeverityExplorer />
      </SubSection>

      <SubSection id={anchors.ratios} title="What each factor compares with">
        <KeyFacts label="Comparisons">
          {comparisonOrder.map((comparison) => {
            const factors = factorsComparedBy(comparison)
            return factors.length === 0 ? null : (
              <KeyFact key={comparison} term={<FactorList factors={factors} isStacked />}>
                {comparisonTexts[comparison]}
              </KeyFact>
            )
          })}
        </KeyFacts>
        <div id={anchors.twoJudgements}>
          <PassFigure
            pickCpus={everyCpu}
            placeholderClass="min-h-[39rem] min-[30rem]:min-h-[33rem] sm:min-h-[34rem] md:min-h-[23rem] xl:min-h-[21.5rem]"
          >
            {(shown) => <TwoJudgements shown={shown} />}
          </PassFigure>
        </div>
      </SubSection>

      <SubSection id={anchors.score} title="From blocks to a Score">
        <Formula label="Over every scale; lower is better">
          <Var>Score</Var> <Op>=</Op> Σ(<Var>block</Var> <Op>×</Op> <Var>seconds</Var>) <Op>÷</Op>
          &nbsp;Σ&nbsp;<Var>seconds</Var>
        </Formula>
        <Prose>
          <p>
            A scale where every run timed out counts {maxSeverity} in every block; one with only
            hidden runs is left out, and the Score says how many scales it covers.
          </p>
        </Prose>
        <div id={anchors.scoreExample}>
          <PassFigure
            pickCpus={everyCpu}
            placeholderClass="min-h-[60.5rem] min-[24rem]:min-h-[59.25rem] min-[30rem]:min-h-[49.5rem] min-[35rem]:min-h-[45.25rem] sm:min-h-[49.75rem] md:min-h-[48.25rem]"
          >
            {(shown) => <ScoreWalkthrough shown={shown} />}
          </PassFigure>
        </div>
      </SubSection>

      <SubSection id={anchors.scoreCaveats} title="Reading a Score with care">
        <Callout tone="caveat" title="A summary to start from">
          <Bullets>
            <li>
              <ReadAs text={saturationText}>
                It saturates at a₄: {ratioText(ratios.last)} or {ratioText(farRatio)} the fastest{' '}
                <SaturatedAt value={farRatio} scale={ratioScale} />, {percentText(lostEvents.last)}{' '}
                or {percentText(fullDeliveryPercent)} lost{' '}
                <SaturatedAt value={fullDeliveryPercent} scale={lostEventLimits} />.
              </ReadAs>
            </li>
            <li>
              Judgments against other libraries move when a faster or lighter one joins; anchors are
              hand-picked, not fitted.
            </li>
            <li>
              Compare the{' '}
              <TextLink href={`#${methodologySections.measurement.id}`}>metrics</TextLink> behind
              it.
            </li>
          </Bullets>
        </Callout>
      </SubSection>
    </MethodSection>
  )
}
