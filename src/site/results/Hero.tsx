import type { ReactNode } from 'react'
import { wholeSecondsOf } from '../../core/scenario.ts'
import { labHarness } from '../../results/versions.ts'
import { browserShortText, machineShortText } from '../data/environmentText.ts'
import { ranEarlierPorts } from '../data/legacyPass.ts'
import type { PassHeader, ScenarioEntry } from '../data/publishedData.ts'
import { compactCount, subscriptionCount } from '../data/scaleText.ts'
import { savedDateText } from '../format/dateText.ts'
import { Unbroken } from '../sections/blocks/Unbroken.tsx'
import { MethodLink } from '../sections/MethodLink.tsx'
import type { MethodTarget } from '../sections/MethodLink.tsx'
import { Note } from '../ui/Note.tsx'
import { PageTitle } from '../ui/PageTitle.tsx'
import { Panel } from '../ui/Panel.tsx'
import { RateRamp } from '../ui/RateRamp.tsx'

type Fact = {
  key: string
  value: string
  detail?: ReactNode
  method?: MethodTarget
  isDeviation?: boolean
  tabletOrder?: string
}

function rangeText(first: number, last: number, format: (value: number) => string) {
  return first === last ? format(first) : `${format(first)}–${format(last)}`
}

function scaleFact(scales: readonly number[]): Fact | null {
  const first = scales.at(0)
  const last = scales.at(-1)
  if (first === undefined || last === undefined) return null
  return {
    key: first === last ? 'Scale' : 'Scales',
    value: rangeText(first, last, String),
    detail: `${rangeText(first, last, subscriptionCount)} subscriptions`,
    method: 'app-scales',
  }
}

function buildFact({ build }: PassHeader): Fact {
  return {
    key: 'React',
    value: build.react,
    detail: build.reactCompiler ? (
      <>
        {build.mode}, <Unbroken>React Compiler on</Unbroken>
      </>
    ) : (
      build.mode
    ),
    tabletOrder: 'md:max-lg:order-2',
  }
}

function machineFact({ environment }: PassHeader): Fact {
  return {
    key: 'Machine',
    value: machineShortText(environment),
    detail: <Unbroken>{environment.os}</Unbroken>,
  }
}

function browserFact({ environment }: PassHeader): Fact {
  return {
    key: 'Browser',
    value: browserShortText(environment),
    tabletOrder: 'md:max-lg:order-1',
  }
}

function cpuFact({ scenario }: ScenarioEntry): Fact | null {
  if (scenario.cpuSlowdown === 1) return null
  return {
    key: 'CPU',
    value: `×${scenario.cpuSlowdown}`,
    detail: 'slowdown, emulated',
    method: 'cpu-slowdown',
    isDeviation: true,
  }
}

function factsOf(pass: PassHeader, entry: ScenarioEntry): Fact[] {
  const { scenario } = entry
  const libraryCount = Object.keys(pass.libraries).length
  const facts: Array<Fact | null> = [
    cpuFact(entry),
    {
      key: 'Ramp',
      value: `${wholeSecondsOf(scenario.durationMs)} s`,
      detail: (
        <RateRamp
          startRate={scenario.startScoreRate}
          endRate={scenario.endScoreRate}
          unit="score events/s"
        />
      ),
      method: 'ramp',
    },
    { key: 'Users', value: compactCount(scenario.userCount) },
    scaleFact(entry.scales),
    {
      key: 'Libraries',
      value: String(libraryCount),
      detail: `× ${entry.runsPerCell} ${entry.runsPerCell === 1 ? 'run' : 'runs'} per cell`,
      method: 'repeats',
    },
    browserFact(pass),
    machineFact(pass),
    buildFact(pass),
  ]
  return facts.filter((fact) => fact !== null)
}

function FactText({ fact }: { fact: Fact }) {
  return (
    <>
      <span className={`font-bold ${fact.isDeviation === true ? 'text-accent' : 'text-ink'}`}>
        {fact.value}
      </span>
      {fact.detail === undefined ? null : <span className="text-ink-muted"> {fact.detail}</span>}
    </>
  )
}

const factValueLook = 'inline-flex min-h-6 items-center py-0.5'

function Facts({ pass, entry }: { pass: PassHeader; entry: ScenarioEntry }) {
  return (
    <Panel
      title="Conditions"
      titleAs="hidden"
      size="caption"
      actions={
        <span className="text-ink-muted">
          Saved <span className="font-bold text-ink">{savedDateText(entry.savedAt)}</span>
        </span>
      }
      actionHeight="text"
      bodyClassName="px-3 py-1.5 sm:py-2"
    >
      <dl
        aria-label="Conditions"
        className="flex flex-wrap gap-x-5 text-xs sm:grid sm:grid-cols-2 sm:gap-x-6 sm:text-[0.8125rem] md:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[repeat(3,auto)] lg:justify-between"
      >
        {factsOf(pass, entry).map((fact) => (
          <div
            key={fact.key}
            className={`flex min-w-0 items-start gap-2 ${fact.tabletOrder ?? ''}`}
          >
            <dt className="shrink-0 leading-6 text-ink-muted sm:w-[10ch]">{fact.key}</dt>
            <dd className="min-w-0 leading-5">
              {fact.method === undefined ? (
                <span className={factValueLook}>
                  <span>
                    <FactText fact={fact} />
                  </span>
                </span>
              ) : (
                <MethodLink to={fact.method} className={factValueLook}>
                  <span>
                    <FactText fact={fact} />
                  </span>
                </MethodLink>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}

function aboutPassTarget(pass: PassHeader): MethodTarget {
  return ranEarlierPorts(pass.id) ? 'legacy-pass' : 'fairness'
}

const runPassComparability =
  'These numbers compare only with other runs of this device: another machine, the runner page in a frame of the Run page and no browser flags set them apart from the published pass.'

function PassNote({ pass }: { pass: PassHeader }) {
  return (
    <Note tone="caveat" label="About these numbers" title={pass.label} className="max-w-3xl">
      <p>
        {pass.note} {pass.harness === labHarness ? `${runPassComparability} ` : null}
        <MethodLink to={aboutPassTarget(pass)}>About this pass</MethodLink>
      </p>
    </Note>
  )
}

type HeroProps = {
  pass: PassHeader | null
  entry: ScenarioEntry | null
}

export function Hero({ pass, entry }: HeroProps) {
  return (
    <section aria-labelledby="results-title" className="space-y-3 sm:space-y-4">
      <div className="space-y-1.5 sm:space-y-2">
        <PageTitle id="results-title">How React state managers cope with a live board</PageTitle>
        <p className="max-w-[68ch] text-[0.9375rem] leading-7 text-ink-muted">
          Each library runs the same live board and the same events inside one large app.{' '}
          <MethodLink look="more" className="whitespace-nowrap">
            How it is measured
          </MethodLink>
        </p>
      </div>
      {pass === null || entry === null ? null : (
        <>
          <Facts pass={pass} entry={entry} />
          <PassNote pass={pass} />
        </>
      )}
    </section>
  )
}
