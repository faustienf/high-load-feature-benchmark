import { wholeSecondsOf } from '../../core/scenario.ts'
import { labHarness } from '../../results/versions.ts'
import { browserShortText, machineShortText } from '../data/environmentText.ts'
import { ranEarlierPorts } from '../data/legacyPass.ts'
import type { PassHeader, ScenarioEntry } from '../data/publishedData.ts'
import { compactCount, subscriptionCount } from '../data/scaleText.ts'
import { savedDateText } from '../format/dateText.ts'
import { MethodLink } from '../sections/MethodLink.tsx'
import type { MethodTarget } from '../sections/MethodLink.tsx'
import { InfoIcon } from '../ui/icons.tsx'
import { ScrollLane } from '../ui/ScrollLane.tsx'

type Fact = { value: string; label: string; method?: MethodTarget }

function rangeText(first: number, last: number, format: (value: number) => string) {
  return first === last ? format(first) : `${format(first)}–${format(last)}`
}

function scaleFact(scales: readonly number[]): Fact | null {
  const first = scales.at(0)
  const last = scales.at(-1)
  if (first === undefined || last === undefined) return null
  return {
    value: rangeText(first, last, String),
    label: `${first === last ? 'scale' : 'scales'}, ${rangeText(first, last, subscriptionCount)} subscriptions`,
    method: 'app-scales',
  }
}

function buildFact({ build }: PassHeader): Fact {
  const compiler = build.reactCompiler ? ', Compiler on' : ''
  return { value: `React ${build.react}`, label: `${build.mode}${compiler}` }
}

function machineFact({ environment }: PassHeader): Fact {
  return { value: machineShortText(environment), label: environment.os }
}

function browserFact({ environment }: PassHeader): Fact {
  return { value: browserShortText(environment), label: 'browser' }
}

function cpuFact({ scenario }: ScenarioEntry): Fact | null {
  if (scenario.cpuSlowdown === 1) return null
  return {
    value: `×${scenario.cpuSlowdown}`,
    label: 'CPU slowdown, emulated',
    method: 'cpu-slowdown',
  }
}

function factsOf(pass: PassHeader, entry: ScenarioEntry): Fact[] {
  const { scenario } = entry
  const libraryCount = Object.keys(pass.libraries).length
  const facts: Array<Fact | null> = [
    cpuFact(entry),
    {
      value: `${wholeSecondsOf(scenario.durationMs)} s`,
      label: `ramp, ${scenario.startScoreRate}→${scenario.endScoreRate} events/s`,
      method: 'ramp',
    },
    { value: compactCount(scenario.userCount), label: 'users' },
    scaleFact(entry.scales),
    {
      value: String(libraryCount),
      label: `${libraryCount === 1 ? 'library' : 'libraries'} × ${entry.runsPerCell} ${entry.runsPerCell === 1 ? 'run' : 'runs'}`,
      method: 'repeats',
    },
    buildFact(pass),
    machineFact(pass),
    browserFact(pass),
    { value: savedDateText(entry.savedAt), label: 'saved' },
  ]
  return facts.filter((fact) => fact !== null)
}

const factPadding = 'block px-2.5 py-0.5 sm:px-3 sm:py-1'

function FactText({ fact }: { fact: Fact }) {
  return (
    <>
      <span className="font-semibold">{fact.value}</span>{' '}
      <span className="text-ink-muted">{fact.label}</span>
    </>
  )
}

function Facts({ pass, entry }: { pass: PassHeader; entry: ScenarioEntry }) {
  return (
    <ScrollLane
      focusLabel="Conditions, scroll sideways for more"
      className="-mx-1 sm:overflow-visible"
    >
      <ul
        aria-label="Conditions"
        className="flex w-max gap-1.5 p-1 sm:w-auto sm:flex-wrap sm:gap-2"
      >
        {factsOf(pass, entry).map((fact) => (
          <li
            key={fact.label}
            className="rounded-full border border-line bg-surface text-[0.8125rem] whitespace-nowrap sm:text-sm"
          >
            {fact.method === undefined ? (
              <span className={factPadding}>
                <FactText fact={fact} />
              </span>
            ) : (
              <MethodLink to={fact.method} className={`rounded-full ${factPadding}`}>
                <FactText fact={fact} />
              </MethodLink>
            )}
          </li>
        ))}
      </ul>
    </ScrollLane>
  )
}

function aboutPassTarget(pass: PassHeader): MethodTarget {
  return ranEarlierPorts(pass.id) ? 'legacy-pass' : 'fairness'
}

const labComparability =
  'These numbers compare only with other runs of this device: another machine, a frame of the Run page and no browser flags set them apart from the published pass.'

function PassNote({ pass }: { pass: PassHeader }) {
  return (
    <div
      role="note"
      aria-label="About these numbers"
      className="flex max-w-3xl gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-[0.8125rem] leading-snug sm:gap-3 sm:rounded-xl sm:p-4 sm:text-sm"
    >
      <InfoIcon className="mt-px size-4 shrink-0 text-warn" />
      <p>
        <span className="font-semibold">{pass.label}.</span> {pass.note}{' '}
        {pass.harness === labHarness ? `${labComparability} ` : null}
        <MethodLink to={aboutPassTarget(pass)}>About this pass</MethodLink>
      </p>
    </div>
  )
}

type HeroProps = {
  pass: PassHeader | null
  entry: ScenarioEntry | null
}

export function Hero({ pass, entry }: HeroProps) {
  return (
    <section aria-labelledby="results-title" className="space-y-2.5 sm:space-y-5">
      <div className="space-y-1.5 sm:space-y-3">
        <h1
          id="results-title"
          className="max-w-3xl text-xl font-semibold tracking-tight text-balance sm:text-3xl lg:text-4xl"
        >
          How React state managers cope with a live board
        </h1>
        <p className="max-w-prose text-sm text-ink-muted sm:text-lg">
          Each library runs the same board and score events in one large app.{' '}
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
