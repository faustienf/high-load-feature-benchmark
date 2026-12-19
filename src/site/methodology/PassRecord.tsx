import type { ReactNode } from 'react'
import { machineTextOf } from '../../results/environment.ts'
import { dataDirectory } from '../data/publishedData.ts'
import type { PublishedPass, ScenarioEntry } from '../data/publishedData.ts'
import { retryDataIndex, useDataIndex } from '../data/resultsData.ts'
import { Button } from '../ui/Button.tsx'
import { Panel } from '../ui/Panel.tsx'
import { TextLink } from '../ui/TextLink.tsx'
import { savedRangeText } from '../format/dateText.ts'
import { countText } from '../format/numberText.ts'

const kilobytes = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

const bytesPerKilobyte = 1000

function rangeText(values: readonly number[]) {
  const first = values.at(0)
  const last = values.at(-1)
  if (first === undefined || last === undefined) return ''
  return first === last ? String(first) : `${first}–${last}`
}

function scenarioText({ scenario, scales, runsPerCell }: ScenarioEntry) {
  const cpu = scenario.cpuSlowdown === 1 ? '' : `, CPU ×${scenario.cpuSlowdown}`
  const scaleWord = scales.length === 1 ? 'scale' : 'scales'
  return `${countText(scenario.userCount)} users${cpu}: ${scaleWord} ${rangeText(scales)}, ${runsPerCell} runs per cell`
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 py-0.5 first:pt-0 max-sm:pb-2 sm:grid-cols-[7rem_minmax(0,1fr)]">
      <dt className="text-ink-muted">{term}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function PassCard({ pass }: { pass: PublishedPass }) {
  const { header, scenarios, downloads } = pass
  const { build, environment } = header
  const saved = savedRangeText(scenarios)
  const whole = downloads.find((download) => download.kind === 'pass')
  return (
    <Panel as="li" title={header.label} headingLevel={3} bodyClassName="space-y-3 p-3">
      <p className="max-w-[68ch] text-sm leading-6 text-ink-muted">{header.note}</p>
      <dl className="text-sm leading-6">
        <Fact term="Build">
          React {build.react}, {build.mode} build, React Compiler{' '}
          {build.reactCompiler ? 'on' : 'off'}
        </Fact>
        <Fact term="Browser">{environment.browser}</Fact>
        <Fact term="System">{environment.os}</Fact>
        <Fact term="Machine">{machineTextOf(environment)}</Fact>
        <Fact term="Libraries">{Object.keys(header.libraries).length}</Fact>
        <Fact term="Scenarios">
          <ul className="space-y-0.5">
            {scenarios.map((entry) => (
              <li key={entry.key}>{scenarioText(entry)}</li>
            ))}
          </ul>
        </Fact>
        {saved === null ? null : <Fact term="Saved">{saved}</Fact>}
      </dl>
      {whole === undefined ? null : (
        <TextLink
          href={`${import.meta.env.BASE_URL}${dataDirectory}/${whole.file}`}
          download
          className="inline-flex min-h-8 items-center text-sm"
        >
          Download the whole pass ({kilobytes.format(whole.bytes / bytesPerKilobyte)} kB of JSON)
        </TextLink>
      )}
    </Panel>
  )
}

export default function PassRecord() {
  const index = useDataIndex()
  if (index.status === 'loading') {
    return (
      <p
        role="status"
        className="grid min-h-48 place-items-center rounded-sm border border-dashed border-line-strong text-sm text-ink-muted"
      >
        Loading the published passes…
      </p>
    )
  }
  if (index.status === 'error') {
    return (
      <div role="alert" className="grid min-h-48 content-center justify-items-start gap-3">
        <p className="text-sm text-ink-muted">The list of published passes did not load.</p>
        <Button onClick={retryDataIndex}>Try again</Button>
      </div>
    )
  }
  return (
    <ul aria-label="Published passes" className="space-y-3">
      {index.value.passes.map((pass) => (
        <PassCard key={pass.header.id} pass={pass} />
      ))}
    </ul>
  )
}
