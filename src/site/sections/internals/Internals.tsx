import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { resultsSections } from '../../results/resultsSections.ts'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { Section } from '../../ui/Section.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { useMediaQuery } from '../../ui/useMediaQuery.ts'
import { HowToRead } from '../HowToRead.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import type { DetailsColumn } from './internalsData.ts'
import { detailsColumnsAt, effectiveScale, scalesWithDetails } from './internalsData.ts'
import { MarksKey } from './MarkGlyph.tsx'
import { hasWastedRenders, recomputeMarksOf } from './marks.ts'
import { RecomputeNotes } from './RecomputeNotes.tsx'
import { RendersByComponent } from './RendersByComponent.tsx'
import { RunConditions } from './RunConditions.tsx'
import { Totals } from './Totals.tsx'
import { UiCheck } from './UiCheck.tsx'
import { WorkPerEvent } from './WorkPerEvent.tsx'

const { id, title } = resultsSections.internals

type BlockProps = {
  title: string
  lead: ReactNode
  children: ReactNode
}

function Block({ title: blockTitle, lead, children }: BlockProps) {
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="space-y-3 py-6 first:pt-0 last:pb-0">
      <div className="space-y-1">
        <h3 id={titleId} className="text-base font-semibold tracking-tight">
          {blockTitle}
        </h3>
        <p className="max-w-prose text-sm text-ink-muted">{lead}</p>
      </div>
      {children}
    </section>
  )
}

function WorkHowToRead() {
  return (
    <HowToRead method="render-counting">
      <p>
        These are calls, not milliseconds; Derive time in Totals has the time. A library that
        delivered every event repeats the same counts in every run.
      </p>
      <p>
        Total adds up the seven values. Its second line compares the sum with the reference, and the
        third spreads the extra calls over the board events that were delivered.
      </p>
      <p>
        When the libraries delivered different numbers of events, their references differ too.
        Reference is compared across every measured library, shown or hidden. It reads “varies” when
        they differ, or drops out when every row differs, and each cell then carries its own
        reference after the slash. A red triangle up marks more recomputes than needed, an amber
        triangle down fewer.
      </p>
    </HowToRead>
  )
}

type BlocksProps = SectionProps & {
  columns: readonly DetailsColumn[]
  measuredColumns: readonly DetailsColumn[]
  scale: number
}

function InternalsBlocks({ columns, measuredColumns, scale, palette, data }: BlocksProps) {
  const isWide = useMediaQuery('wide')
  const tableProps = { columns, palette, scale }
  return (
    <div className="divide-y divide-line">
      <Block
        title="Work per event"
        lead={
          <>
            How much derived work each library does with its own memoization tools: a diagnostic,
            not part of the Score. Each count sits next to{' '}
            <MethodLink to="render-counting">the reference</MethodLink>, how many times the data the
            value reads changed. Bold green means no extra work.
          </>
        }
      >
        <WorkPerEvent {...tableProps} measuredColumns={measuredColumns} />
        <MarksKey marks={recomputeMarksOf(columns)} />
        <RecomputeNotes columns={columns} passId={data.pass.id} scenario={data.scenario} />
        <WorkHowToRead />
      </Block>
      <Block
        title="Renders by component"
        lead={
          <>
            Commits of each tracked component, then how many of them were{' '}
            <MethodLink to="render-counting">wasted</MethodLink> because the view came out the same
            as before.
          </>
        }
      >
        <RendersByComponent {...tableProps} />
        <MarksKey marks={hasWastedRenders(columns) ? ['over'] : []} />
      </Block>
      <Block
        title="Totals"
        lead={
          isWide
            ? 'Everything one run cost, one row per library.'
            : 'Everything one run cost. Pick a metric to compare, or open a library for all of its totals.'
        }
      >
        <Totals {...tableProps} measuredColumns={measuredColumns} />
      </Block>
      <Block
        title="UI check"
        lead={
          <>
            After every filter or sort change and at the end of the run, the views on screen are{' '}
            <MethodLink to="correctness-checks">
              compared with the views the state expects
            </MethodLink>
            .
          </>
        }
      >
        <UiCheck columns={columns} palette={palette} />
      </Block>
    </div>
  )
}

export function Internals(props: SectionProps) {
  const { data, visibleTechnologies, palette, cpuControl } = props
  const [requestedScale, setRequestedScale] = useState<number | null>(null)
  const options = scalesWithDetails(data.results, data.scales, visibleTechnologies)
  const scale = effectiveScale(options, requestedScale)
  const lead = (
    <>
      What each library did inside one run: renders, recomputes and totals. Every column is{' '}
      <MethodLink to="details-run">the median run of its cell</MethodLink>.
    </>
  )

  if (scale === null) {
    return (
      <Section id={id} title={title} lead={lead} actions={cpuControl}>
        <EmptyState title="No run details for the libraries shown">
          This scenario saved no per-run details for the selected libraries.
        </EmptyState>
      </Section>
    )
  }

  const columns = detailsColumnsAt(data.results, scale, visibleTechnologies)
  const measuredColumns = detailsColumnsAt(data.results, scale, data.technologies)
  return (
    <Section id={id} title={title} lead={lead} actions={cpuControl}>
      <div className="space-y-6">
        <div className="space-y-3">
          <Segmented
            label="App scale"
            prefix="Scale"
            options={data.scales.map((option) => ({
              value: option,
              label: String(option),
              isDisabled: !options.includes(option),
            }))}
            value={scale}
            onChange={setRequestedScale}
          />
          <RunConditions columns={columns} palette={palette} scale={scale} />
        </div>
        <InternalsBlocks
          {...props}
          columns={columns}
          measuredColumns={measuredColumns}
          scale={scale}
        />
      </div>
    </Section>
  )
}
