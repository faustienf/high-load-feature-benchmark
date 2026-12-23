import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { defaultRepeats, maxRepeats } from '../../core/scenario.ts'
import { benchViewport } from '../../results/environment.ts'
import type { PlannedScenario } from '../../results/scenarioSet.ts'
import { technologyMetas } from '../../technologies/metas.ts'
import { countText } from '../format/numberText.ts'
import { LibraryName } from '../palette/LibraryName.tsx'
import { inLibraryOrder } from '../data/libraryOrder.ts'
import { technologyStyle } from '../palette/palette.ts'
import { useDeviceDataset } from '../data/deviceDatasetState.ts'
import { deviceResultsPath } from '../state/datasetChoice.ts'
import { technologyFilterFor, useTechnologySelection } from '../state/pageState.ts'
import { Button } from '../ui/Button.tsx'
import { checkboxLook, checkedRowLook, labelFocusLook, radioLook } from '../ui/choiceLooks.ts'
import { Code } from '../ui/Code.tsx'
import { ArrowRightIcon, PlayIcon } from '../ui/icons.tsx'
import { DotBar } from '../ui/DotBar.tsx'
import { Note } from '../ui/Note.tsx'
import { Panel } from '../ui/Panel.tsx'
import { Section } from '../ui/Section.tsx'
import { Segmented } from '../ui/Segmented.tsx'
import { TextLink } from '../ui/TextLink.tsx'
import { scrollBehavior, useMediaQuery } from '../ui/useMediaQuery.ts'
import { runCountText } from './datasetFacts.ts'
import { RunMethod } from './RunMethod.tsx'
import {
  findRunPageScenario,
  runPageQueueOf,
  runnerUrlOf,
  runPageScenarioDetail,
  runPageScenarioTitle,
  runPageScenarios,
  leastMinutesOf,
  runCountOf,
} from './runPlan.ts'
import { noticeLineLook } from './noticeLooks.ts'
import type { NoticeTone } from './noticeLooks.ts'
import { NoticeTag } from './NoticeTag.tsx'
import { downloadPass } from './passFile.ts'
import { RunWindow, runWindowBorderPx, runWindowChromePx } from './RunWindow.tsx'
import type { RunQueue, QueueResult, QueueView } from './useRunQueue.ts'

const base = import.meta.env.BASE_URL
const catalogIds = technologyMetas.map((meta) => meta.id)
const shownIds = inLibraryOrder(catalogIds)
const repeatOptions = Array.from({ length: maxRepeats }, (_, index) => ({
  value: index + 1,
  label: String(index + 1),
}))
const isProductionBuild = import.meta.env.PROD
const runFrameLook = isProductionBuild ? 'measured' : 'highlighted'
const runPanelChromePx = 88 + runWindowChromePx
const smallestFrameHeightPx = 480
const unitSpace = '\u00a0'

const queueProgressColor = 'var(--color-accent)'
const blockedStorageText =
  'This browser blocks site storage, so the results stay in this tab only and are gone when you close it. Export them to keep them.'

function frameHeightFor(windowHeight: number) {
  return Math.max(
    smallestFrameHeightPx,
    Math.min(benchViewport.height, Math.floor(windowHeight - runPanelChromePx)),
  )
}

function countedText(count: number, one: string, many: string) {
  return `${countText(count)} ${count === 1 ? one : many}`
}

function planText(planned: PlannedScenario, libraryCount: number, repeats: number) {
  const factors = [
    countedText(libraryCount, 'library', 'libraries'),
    countedText(planned.scales.length, 'scale', 'scales'),
    `${countedText(repeats, 'run', 'runs')} per cell`,
  ]
  return `${factors.join(' × ')} = ${runCountText(runCountOf(planned, libraryCount, repeats))}`
}

function durationText(planned: PlannedScenario, runCount: number) {
  const replaces = isProductionBuild
    ? ' A new queue replaces the saved results of this device.'
    : ''
  return `At least ${countText(leastMinutesOf(planned, runCount))}${unitSpace}min.${replaces}`
}

type PlanProps = { planned: PlannedScenario | undefined; libraryCount: number; repeats: number }

function Plan({ planned, libraryCount, repeats }: PlanProps) {
  const runCount = planned === undefined ? 0 : runCountOf(planned, libraryCount, repeats)
  return (
    <p className="max-w-prose text-sm leading-6 text-ink-muted">
      {planned === undefined || runCount === 0 ? (
        'No library is picked.'
      ) : (
        <>
          <span className="block">{planText(planned, libraryCount, repeats)}</span>
          <span className="block">{durationText(planned, runCount)}</span>
        </>
      )}
    </p>
  )
}

function LibraryPicker() {
  const filter = technologyFilterFor(catalogIds)
  const picked = useTechnologySelection(filter)
  const titleId = useId()
  return (
    <Panel
      title="Libraries"
      titleId={titleId}
      headingLevel={3}
      actionHeight="compact"
      actions={
        <>
          <Button size="compact" variant="outline" onClick={filter.showAll}>
            All
          </Button>
          <Button size="compact" variant="outline" onClick={filter.showNone}>
            None
          </Button>
        </>
      }
      bodyClassName="space-y-2"
    >
      <fieldset aria-labelledby={titleId} className="min-w-0">
        <ul className="-mx-1.5 grid grid-cols-[repeat(auto-fill,minmax(min(16rem,100%),1fr))] gap-x-3">
          {shownIds.map((technology) => (
            <li key={technology}>
              <label
                data-tech={technology}
                className="flex min-h-9 cursor-pointer items-center gap-2.5 px-1.5 text-sm hover:bg-surface-raised"
              >
                <input
                  type="checkbox"
                  className={checkboxLook()}
                  checked={picked.includes(technology)}
                  onChange={() => filter.toggle(technology)}
                />
                <span className="min-w-0">
                  <LibraryName technology={technology} />
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <p className="text-xs text-ink-muted">
        The same choice sets the library filter of the results and methodology pages.
      </p>
    </Panel>
  )
}

type ScenarioPickerProps = {
  value: string
  onChange: (key: string) => void
}

function ScenarioPicker({ value, onChange }: ScenarioPickerProps) {
  const titleId = useId()
  return (
    <Panel title="Scenario" titleId={titleId} headingLevel={3} bodyClassName="space-y-2">
      <fieldset aria-labelledby={titleId} className="min-w-0">
        <div className="-mx-1.5 grid gap-0.5">
          {runPageScenarios.map((planned) => (
            <label
              key={planned.key}
              className={`group flex min-h-9 cursor-pointer items-center gap-2.5 px-1.5 py-1 text-sm hover:bg-surface-raised ${checkedRowLook} ${labelFocusLook}`}
            >
              <input
                type="radio"
                name="run-scenario"
                value={planned.key}
                checked={planned.key === value}
                onChange={() => onChange(planned.key)}
                className={radioLook}
              />
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                <span className="w-28">{runPageScenarioTitle(planned)}</span>
                <span className="text-xs font-normal text-ink-muted group-has-checked:text-select-ink">
                  {runPageScenarioDetail(planned)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="max-w-prose text-xs leading-5 text-ink-muted">
        CPU ×1 only. The published CPU ×4 scenario slows the processor through the DevTools
        protocol, which only the <Code>pnpm bench</Code> driver can reach; a web page cannot slow
        itself down.
      </p>
    </Panel>
  )
}

type RepeatPickerProps = {
  value: number
  onChange: (repeats: number) => void
}

function RepeatPicker({ value, onChange }: RepeatPickerProps) {
  return (
    <Panel title="Runs per cell" headingLevel={3} bodyClassName="space-y-2">
      <Segmented label="Runs per cell" options={repeatOptions} value={value} onChange={onChange} />
      <p className="w-0 min-w-full text-xs leading-5 text-ink-muted">
        A cell is one library at one scale. Even repeats run the cells in reverse order.
      </p>
    </Panel>
  )
}

type QueueChoice = {
  scenarioKey: string
  repeats: number
}

type QueueFormProps = {
  choice: QueueChoice
  onChoose: (choice: QueueChoice) => void
  onStart: RunQueue['start']
}

function QueueForm({ choice, onChoose, onStart }: QueueFormProps) {
  const formRef = useRef<HTMLFormElement | null>(null)
  const { scenarioKey, repeats } = choice
  const technologies = useTechnologySelection(technologyFilterFor(catalogIds))
  const device = useDeviceDataset()
  const isStorageBlocked = device.status === 'ready' && device.storage === 'tab'
  const planned: PlannedScenario | undefined = findRunPageScenario(scenarioKey)
  const runCount = planned === undefined ? 0 : runCountOf(planned, technologies.length, repeats)
  const canStart = runCount > 0

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = formRef.current
    if (!canStart || planned === undefined || form === null) return
    const width = Math.min(
      benchViewport.width,
      Math.floor(form.clientWidth) - 2 * runWindowBorderPx,
    )
    onStart({
      tickets: runPageQueueOf(planned, technologies, repeats),
      technologies,
      frame: { width, height: frameHeightFor(window.innerHeight) },
    })
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-3">
      <LibraryPicker />
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
        <ScenarioPicker
          value={scenarioKey}
          onChange={(key) => onChoose({ ...choice, scenarioKey: key })}
        />
        <RepeatPicker
          value={repeats}
          onChange={(count) => onChoose({ ...choice, repeats: count })}
        />
      </div>
      {isStorageBlocked ? (
        <Note tone="caveat" label="Storage blocked" className="max-w-prose">
          <p>{blockedStorageText}</p>
        </Note>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-1">
        <Button type="submit" variant="solid" disabled={!canStart}>
          <PlayIcon className="size-3.5 shrink-0" />
          {runCount === 0 ? 'Pick a library' : `Start ${runCountText(runCount)}`}
        </Button>
        <Plan planned={planned} libraryCount={technologies.length} repeats={repeats} />
      </div>
      {isProductionBuild ? null : (
        <Note tone="caveat" label="Development build" className="max-w-prose">
          <p>
            A development build plays the runs with render highlighting and saves nothing: the
            numbers of React's development mode are not measurements. Measure in a production build
            (<Code>pnpm build</Code>, then <Code>pnpm preview</Code>).
          </p>
        </Note>
      )}
    </form>
  )
}

function statusTextOf(view: QueueView) {
  switch (view.phase) {
    case 'preparing':
      return `Reading this browser before ${runCountText(view.total)}…`
    case 'running': {
      const ticket = view.tickets[view.index]
      if (ticket === undefined) return 'Running…'
      const label = technologyStyle(ticket.technology).label
      return `Run ${countText(view.index + 1)} of ${countText(view.tickets.length)}: ${label}, scale ${ticket.scale}, repeat ${ticket.repeat}`
    }
    case 'saving':
      return 'Checking and saving the results…'
    default:
      return ''
  }
}

function queueProgressOf(view: RunPanelProps['view']) {
  switch (view.phase) {
    case 'preparing':
      return { finished: 0, total: view.total }
    case 'running':
      return { finished: view.index, total: view.tickets.length }
    case 'saving':
      return { finished: view.finishedRuns, total: view.total }
  }
}

type RunPanelProps = {
  view: Extract<QueueView, { phase: 'preparing' | 'running' | 'saving' }>
  onStop: () => void
}

function RunPanel({ view, onStop }: RunPanelProps) {
  const runColumnRef = useRef<HTMLDivElement | null>(null)
  const stopRef = useRef<HTMLButtonElement | null>(null)
  const ticket = view.phase === 'running' ? (view.tickets[view.index] ?? null) : null
  const runUrl = ticket === null ? null : runnerUrlOf(base, ticket, runFrameLook)
  const { frame } = view
  const progress = queueProgressOf(view)

  useEffect(() => {
    stopRef.current?.focus({ preventScroll: true })
    runColumnRef.current?.scrollIntoView({ block: 'end', behavior: scrollBehavior() })
  }, [])

  return (
    <div className="space-y-3">
      <div ref={runColumnRef} className="flex w-fit max-w-full scroll-mb-4 flex-col gap-3">
        <div className="flex min-h-11 items-center gap-3 contain-inline-size">
          <p role="status" className="min-w-0 flex-1 truncate text-sm font-bold">
            {statusTextOf(view)}
          </p>
          <span
            aria-hidden="true"
            className="flex shrink-0 items-center gap-2 text-xs text-ink-muted"
          >
            <span className="w-32 shrink-0">
              <DotBar
                share={progress.total === 0 ? 0 : progress.finished / progress.total}
                color={queueProgressColor}
              />
            </span>
            {countText(progress.finished)}/{countText(progress.total)} done
          </span>
          <Button ref={stopRef} onClick={onStop} disabled={view.phase === 'saving'}>
            Stop
          </Button>
        </div>
        <RunWindow
          address={runUrl === null ? null : `${window.location.host}${runUrl}`}
          frame={frame}
        >
          {ticket === null || runUrl === null ? null : (
            <iframe
              key={ticket.runId}
              data-runner-frame=""
              src={runUrl}
              title={`Benchmark run ${ticket.runId}`}
              width={frame.width}
              height={frame.height}
              className="block border-0"
            />
          )}
        </RunWindow>
      </div>
      <p className="max-w-prose text-sm text-ink-muted">
        Keep this tab in front and the frame in view. This page stays still while a run plays; the
        progress moves on between runs.
      </p>
    </div>
  )
}

function endText(result: QueueResult) {
  const { end, finishedRuns, total } = result
  switch (end.kind) {
    case 'done':
      return `The queue finished: ${runCountText(finishedRuns)} of ${countText(total)}.`
    case 'stopped':
      return `Stopped after ${runCountText(finishedRuns)} of ${countText(total)}.`
    case 'failed': {
      const at =
        end.ticket === null
          ? 'before the first run'
          : `at ${technologyStyle(end.ticket.technology).label}, scale ${end.ticket.scale}, repeat ${end.ticket.repeat}`
      return `The queue stopped ${at}: ${end.message}`
    }
  }
}

function saveText(result: QueueResult) {
  const { save } = result
  switch (save.kind) {
    case 'saved':
      return 'The finished runs are saved as This device.'
    case 'empty':
      return 'No run finished, so nothing was saved.'
    case 'rejected':
      return `The results did not pass the check and were not saved: ${save.message}`
    case 'unsaved':
      return blockedStorageText
    case 'notMeasured':
      return 'A development build saves nothing: the runs played with render highlighting.'
  }
}

function noticeToneOf(result: QueueResult): NoticeTone {
  if (result.end.kind === 'failed') return 'bad'
  if (result.save.kind === 'saved' || result.save.kind === 'notMeasured') return 'done'
  return 'warn'
}

function QueueNotice({ result }: { result: QueueResult }) {
  const noticeRef = useRef<HTMLDivElement | null>(null)
  const tone = noticeToneOf(result)
  const isProblem = tone !== 'done'
  const { save } = result

  useEffect(() => {
    noticeRef.current?.focus({ preventScroll: true })
    noticeRef.current?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
  }, [])

  return (
    <div
      ref={noticeRef}
      tabIndex={-1}
      role={isProblem ? 'alert' : 'status'}
      className={`scroll-mt-4 py-0.5 text-sm outline-none focus-visible:outline-2 focus-visible:outline-focus ${noticeLineLook}`}
    >
      <NoticeTag tone={tone} />
      <div className="grid justify-items-start gap-1.5">
        <p className={result.end.kind === 'failed' ? 'font-bold text-bad' : 'font-bold'}>
          {endText(result)}
        </p>
        <p className="text-ink-muted">{saveText(result)}</p>
        {save.kind === 'saved' || save.kind === 'unsaved' ? (
          <TextLink look="action" href={deviceResultsPath(base)} className="min-h-8">
            See them on the results page
            <ArrowRightIcon />
          </TextLink>
        ) : null}
        {save.kind === 'unsaved' ? (
          <Button size="compact" onClick={() => downloadPass(save.pass)}>
            Export JSON
          </Button>
        ) : null}
      </div>
    </div>
  )
}

type OfferedQueueProps = {
  queue: RunQueue
  choice: QueueChoice
  onChoose: (choice: QueueChoice) => void
}

function OfferedQueue({ queue, choice, onChoose }: OfferedQueueProps) {
  const { view } = queue
  if (view.phase === 'preparing' || view.phase === 'running' || view.phase === 'saving') {
    return <RunPanel view={view} onStop={queue.stop} />
  }
  return (
    <div className="space-y-4">
      {view.phase === 'finished' ? <QueueNotice result={view.result} /> : null}
      <QueueForm choice={choice} onChoose={onChoose} onStart={queue.start} />
    </div>
  )
}

export function QueueSection({ queue }: { queue: RunQueue }) {
  const isDesktop = useMediaQuery('desktopPointer')
  const canOfferRuns = isDesktop || queue.isBusy
  const [choice, setChoice] = useState<QueueChoice>({
    scenarioKey: runPageScenarios[0]?.key ?? '',
    repeats: defaultRepeats,
  })
  return (
    <Section
      id="queue"
      title="Queue"
      mark="1"
      lead="Each run plays the live board in a frame of this page, one library and scale at a time."
    >
      <div className="space-y-4">
        {canOfferRuns ? (
          <OfferedQueue queue={queue} choice={choice} onChoose={setChoice} />
        ) : (
          <Note label="Desktop only" className="max-w-prose">
            <p>
              Runs are offered on desktop browsers with a mouse or trackpad: a queue keeps the
              processor busy for many minutes, which phones and tablets slow down.
            </p>
          </Note>
        )}
        <RunMethod />
      </div>
    </Section>
  )
}
