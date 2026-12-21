import type { ReactNode } from 'react'
import { formatValue } from '../../../analysis/formatValue.ts'
import { blockSeconds } from '../../../analysis/scoreboard.ts'
import type { CurrentComparison, CurrentFactor } from '../../../analysis/scoringRules.ts'
import {
  limitScaleAt,
  lostEventLimits,
  ratioScale,
  scoringRules,
  uiLatencyLimits,
} from '../../../analysis/scoringRules.ts'
import type { FactorScale } from '../../../analysis/severity.ts'
import { maxSeverity } from '../../../analysis/severity.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { ratioText } from '../../sections/heatmap/factorAmounts.ts'
import { factorScaleUses } from '../../sections/heatmap/factorScales.ts'
import { lowerCaseFactor } from '../../sections/heatmap/factorText.ts'
import { PassFigure } from '../data/PassFigure.tsx'
import { everyCpu } from '../data/passData.ts'
import { AnchorTable } from '../diagrams/AnchorTable.tsx'
import { ScoreWalkthrough } from '../diagrams/ScoreWalkthrough.tsx'
import { SeverityExplorer } from '../diagrams/SeverityExplorer.tsx'
import { TwoJudgements } from '../diagrams/TwoJudgements.tsx'
import { Code } from '../../ui/Code.tsx'
import { listText } from '../../format/listText.ts'
import { percentText } from '../../format/numberText.ts'
import { defaultBlocks, emulatedCpuSlowdown, ratioNeedsLibraries } from '../facts/harnessFacts.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import {
  Bullets,
  Callout,
  FactorChip,
  Formula,
  KeyFact,
  KeyFacts,
  MethodSection,
  Op,
  Prose,
  SubSection,
  Var,
} from '../prose.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import { TextLink } from '../../ui/TextLink.tsx'

const anchors = methodologyAnchors

function firstAndLast({ anchors: [first, , , , last] }: FactorScale) {
  return { first, last }
}

const ratios = firstAndLast(ratioScale)

function ratioRangeOf(comparison: CurrentComparison) {
  const [factor] = scoringRules.factors.filter(
    (candidate) => scoringRules.factorRules[candidate].comparison === comparison,
  )
  const rule = factor === undefined ? null : scoringRules.factorRules[factor]
  if (rule === null || rule.comparison === 'limit') return ratios
  return firstAndLast(rule.comparison === 'lowerOfLimitAndBest' ? rule.versusBest : rule.scale)
}

function ratioRangeText(comparison: CurrentComparison) {
  const { first, last } = ratioRangeOf(comparison)
  return `up to ${ratioText(first)} is fine, ${ratioText(last)} or more the worst`
}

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
      Ratio to the fastest library at the scale, hidden ones included, so filtering never changes a
      color: {ratioRangeText('fastest')}. Needs {ratioNeedsLibraries} libraries.
    </>
  ),
  lowerOfLimitAndBest: (
    <>
      Judged per block against a fixed limit and as a ratio to the block’s best (lowest) value,
      shown as vs best ({ratioRangeText('lowerOfLimitAndBest')}); the milder counts. With under{' '}
      {ratioNeedsLibraries} values, the limit alone. UI latency limits grow with the{' '}
      <TextLink href={`#${anchors.cpuSlowdown}`}>CPU slowdown</TextLink>:{' '}
      {latencyText(baseLatency.first)}–{latencyText(baseLatency.last)} at ×1,{' '}
      {latencyText(slowerLatency.first)}–{latencyText(slowerLatency.last)} at ×{emulatedCpuSlowdown}
      .
    </>
  ),
  limit: (
    <>
      100% − the <TextLink href={`#${anchors.deliveredShare}`}>delivered share</TextLink>, median of
      the counted runs, one value per scale in every block: {percentText(lostEvents.first)} → 0,{' '}
      {percentText(lostEvents.last)} → {maxSeverity}.
    </>
  ),
}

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
        <Prose>
          <p>
            Five anchors per factor: at or below the first a value gets 0, at or above the last{' '}
            {maxSeverity}, one point per step between.
          </p>
        </Prose>
        <AnchorTable />
        <div className="grid max-w-3xl gap-2 md:grid-cols-2">
          <Formula label="Log scale: times and ratios">
            <Var>k</Var> <Op>+</Op> ln(<Var>v</Var> <Op>÷</Op> aₖ) <Op>÷</Op> ln(aₖ₊₁ <Op>÷</Op> aₖ)
          </Formula>
          <Formula label={`Linear: ${listText(linearScaleNames)}`}>
            <Var>k</Var> <Op>+</Op> (<Var>v</Var> <Op>−</Op> aₖ) <Op>÷</Op> (aₖ₊₁ <Op>−</Op> aₖ)
          </Formula>
        </div>
        <Prose>
          <p className="text-sm text-ink-muted">
            v is the value, k the severity of anchor aₖ just below it. A log scale counts how many
            times larger.
          </p>
        </Prose>
        <SeverityExplorer />
      </SubSection>

      <SubSection id={anchors.ratios} title="What each factor compares with">
        <KeyFacts label="Comparisons">
          {comparisonOrder.map((comparison) => {
            const factors = factorsComparedBy(comparison)
            return factors.length === 0 ? null : (
              <KeyFact key={comparison} term={<FactorChips factors={factors} />}>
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
          <Var>Score</Var> <Op>=</Op> Σ(<Var>block severity</Var> <Op>×</Op> <Var>seconds</Var>){' '}
          <Op>÷</Op> Σ <Var>seconds</Var>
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
            placeholderClass="min-h-[56rem] min-[24rem]:min-h-[53.5rem] min-[30rem]:min-h-[45rem] min-[35rem]:min-h-[42rem] sm:min-h-[46.5rem] md:min-h-[45rem] xl:min-h-[43.5rem]"
          >
            {(shown) => <ScoreWalkthrough shown={shown} />}
          </PassFigure>
        </div>
      </SubSection>

      <SubSection id={anchors.scoreCaveats} title="Reading a Score with care">
        <Callout tone="caveat" title="A summary to start from">
          <Bullets>
            <li>
              It saturates: {ratioText(ratios.last)} the fastest time per event scores {maxSeverity}
              , like falling behind for good, and losing {percentText(lostEvents.last)} scores{' '}
              {maxSeverity} however much more is lost.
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
