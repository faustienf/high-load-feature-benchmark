import { useState } from 'react'
import type { Reading } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { passNameOf } from '../../data/legacyPass.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import { amountFormatter } from '../../sections/heatmap/factorAmounts.ts'
import { FactorTerm } from '../../sections/heatmap/FactorSymbol.tsx'
import { factorValueUnits, isJudgedTwice, isLimit } from '../../sections/heatmap/factorScales.ts'
import { lowerCaseFactor } from '../../sections/heatmap/factorText.ts'
import { Panel } from '../../ui/Panel.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { ShownScenarios } from '../data/passData.ts'
import { scenarioAtCpu } from '../data/passData.ts'
import { widestGapOf } from '../data/twoJudgements.ts'
import { JudgementGauges } from './JudgementGauges.tsx'

const twoWayFactors = shownFactors.filter(isJudgedTwice)

function countedText(reading: Reading) {
  if (reading.counted === null) return 'nothing counts'
  return isLimit(reading.counted) ? 'the limit counts' : 'vs best counts'
}

type ExamplePanelProps = {
  data: ScenarioData
  factor: CurrentFactor
  limitIsMilder: boolean
  technologies: readonly string[]
}

function ExamplePanel({ data, factor, limitIsMilder, technologies }: ExamplePanelProps) {
  const cpu = data.scenario.cpuSlowdown
  const example = widestGapOf(data, factor, limitIsMilder, technologies)
  if (example === null) return null
  const { reading, block } = example
  const format = amountFormatter(factorValueUnits[factor], [
    reading.value,
    reading.baseline?.value ?? reading.value,
  ])
  return (
    <Panel
      data-tech={example.technology}
      title={`CPU ×${cpu}`}
      titleAs="text"
      size="box"
      actions={<span className="text-ink-muted">{countedText(reading)}</span>}
      actionHeight="text"
      bodyClassName="space-y-3 p-3 sm:px-4"
    >
      <p className="text-sm leading-6 text-ink-muted">
        <LibraryName technology={example.technology} />, scale {example.scale}, {block.startSecond}–
        {block.endSecond} s: {lowerCaseFactor(factor)}{' '}
        <span className="font-bold whitespace-nowrap text-ink">{format(reading.value)}</span>
        {reading.baseline === null ? null : (
          <>
            , lowest in the block{' '}
            <span className="font-bold whitespace-nowrap text-ink">
              {format(reading.baseline.value)}
            </span>
          </>
        )}
      </p>
      <JudgementGauges factor={factor} reading={reading} cpuSlowdown={cpu} />
    </Panel>
  )
}

export function TwoJudgements({ shown }: { shown: ShownScenarios }) {
  const [factor, setFactor] = useState<CurrentFactor>(twoWayFactors[0] ?? 'uiLatency')
  const { cpuOptions, technologies } = shown
  const fullSpeed = cpuOptions[0]
  return (
    <figure className="space-y-3">
      {twoWayFactors.length > 1 ? (
        <Segmented
          label="Factor"
          options={twoWayFactors.map((value) => ({
            value,
            label: <FactorTerm factor={value} nameClassName="max-sm:sr-only" />,
          }))}
          value={factor}
          onChange={setFactor}
        />
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {cpuOptions.map((cpu) => {
          const data = scenarioAtCpu(shown.scenarios, cpu)
          return data === null ? null : (
            <ExamplePanel
              key={cpu}
              data={data}
              factor={factor}
              limitIsMilder={cpu === fullSpeed}
              technologies={technologies}
            />
          )
        })}
      </div>
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        Real blocks from {passNameOf(shown.pass.header)} where the two judgements differ most. The
        marker shows the value on each scale; the milder judgement counts.
      </figcaption>
    </figure>
  )
}
