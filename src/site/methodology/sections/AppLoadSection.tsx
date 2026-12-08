import {
  featureBucketSize,
  getAppComponentReads,
  getAppSize,
  readsPerComponent,
  requestDurationMs,
} from '../../../core/appLoad.ts'
import { scales } from '../../../core/scenario.ts'
import { createSideEffects, sideEffectsPerScale } from '../../../core/sideEffects.ts'
import { sideEffectKinds } from '../../../core/types.ts'
import type { SideEffectKind } from '../../../core/types.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { ScaleGrowth } from '../diagrams/ScaleGrowth.tsx'
import { perSecondText } from '../facts/describe.ts'
import { paceOf } from '../facts/scheduleFacts.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import { MethodSection, Prose, SubSection, measure } from '../prose.tsx'
import { Code } from '../../ui/Code.tsx'

const anchors = methodologyAnchors

const kindMeanings: Readonly<Record<SideEffectKind, string>> = {
  before: 'before the action reaches the store',
  after: 'after the store applied it',
  onSelectorChange: 'when a selected value changes',
  onTransition: 'compares state before and after',
  async: 'starts from the old state, finishes later',
}

function hasOneEffectPerFeature(scale: number) {
  const { features } = getAppSize(scale)
  const effects = createSideEffects(scale, features)
  return new Set(effects.map((effect) => effect.featureId)).size === effects.length
}

const oneEffectPerFeature = scales.every(hasOneEffectPerFeature)

const readNames = Object.keys(getAppComponentReads(0, getAppSize(1).features)).map((read) =>
  read.replace(/[A-Z]$/, ''),
)

export function AppLoadSection() {
  return (
    <MethodSection
      section={methodologySections.appLoad}
      takeaway="Scale 1 is sized after a large production React app, and each scale adds the same again: features, hidden subscribers and side effects, all on the board’s store."
    >
      <SubSection id={anchors.appScales} title="App scales">
        <ScaleGrowth />
        <Prose>
          <p>
            A feature holds a counter, a request status and its last data. Counters move{' '}
            <strong>{perSecondText(paceOf('featureCounter').perSecond)}</strong> and requests start{' '}
            <strong>{perSecondText(paceOf('requestStart').perSecond)}</strong> per scale, each
            finishing {requestDurationMs} ms later. This traffic is a choice, not a measurement.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.hiddenComponents} title="Hidden components">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <ol aria-label="One hidden component’s reads" className="flex flex-wrap gap-1.5">
            {readNames.map((name, index) => (
              <li
                key={index}
                className="rounded-md border border-line bg-surface-raised px-2 py-0.5 font-mono text-xs"
              >
                {name}
              </li>
            ))}
          </ol>
          <p className="text-xs text-ink-muted">
            {readsPerComponent} subscriptions per hidden component, to neighboring features
          </p>
        </div>
        <Prose>
          <p>
            A bucket is the counter ÷ {featureBucketSize}, rounded down, so most counter changes
            alter no view, yet the store must confirm that for every subscriber: the work this layer
            adds. They render hidden in the board’s React root, never virtualized, every view
            checked.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.sideEffects} title="Side effects">
        <Prose>
          <p>
            Each belongs to one feature{oneEffectPerFeature ? ', no two to the same one,' : ''} and
            runs exactly once per finished request. Its body only counts the run, so the cost is
            deciding what runs. Per scale:
          </p>
        </Prose>
        <ul className={`${measure} divide-y divide-line border-y border-line text-sm`}>
          {sideEffectKinds.map((kind) => (
            <li
              key={kind}
              className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-baseline gap-x-2 py-1.5"
            >
              <span className="text-right font-semibold tabular-nums">
                {sideEffectsPerScale[kind]}
              </span>
              <span>
                <Code>{kind}</Code> <span className="text-ink-muted">{kindMeanings[kind]}</span>
              </span>
            </li>
          ))}
        </ul>
        <Prose>
          <p>
            Kinds matter to a store middleware, as in <LibraryName technology="redux" />: it walks
            every callback on every action, board ones too, so its cost grows with the scale.
            Effects tied to a feature’s own data run only for the feature that changed.
          </p>
        </Prose>
      </SubSection>
    </MethodSection>
  )
}
