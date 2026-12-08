import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { defaultRepeats, maxRepeats } from '../../core/scenario.ts'
import { benchViewport } from '../../results/environment.ts'
import type { PlannedScenario } from '../../results/scenarioSet.ts'
import { technologyMetas } from '../../technologies/metas.ts'
import { countText } from '../format/numberText.ts'
import { LibraryName } from '../palette/LibraryName.tsx'
import { technologyStyle } from '../palette/palette.ts'
import { useDeviceDataset } from '../data/deviceDatasetState.ts'
import { deviceResultsPath } from '../state/datasetChoice.ts'
import { technologyFilterFor, useTechnologySelection } from '../state/pageState.ts'
import { Button } from '../ui/Button.tsx'
import { Code } from '../ui/Code.tsx'
import { ArrowRightIcon } from '../ui/icons.tsx'
import { Section } from '../ui/Section.tsx'
import { Segmented } from '../ui/Segmented.tsx'
import { TextLink } from '../ui/TextLink.tsx'
import { scrollBehavior, useMediaQuery } from '../ui/useMediaQuery.ts'
import { runCountText } from './datasetFacts.ts'
import { LabMethod } from './LabMethod.tsx'
import {
  findLabScenario,
  labQueueOf,
  labRunUrl,
  labScenarioDetail,
  labScenarioTitle,
  labScenarios,
  leastMinutesOf,
  runCountOf,
} from './labPlan.ts'
import { downloadPass } from './passFile.ts'
import { RunWindow, runWindowBorderPx, runWindowChromePx } from './RunWindow.tsx'
import type { LabQueue, QueueResult, QueueView } from './useLabQueue.ts'

const base = import.meta.env.BASE_URL
const catalogIds = technologyMetas.map((meta) => meta.id)
const repeatOptions = Array.from({ length: maxRepeats }, (_, index) => ({
  value: index + 1,
  label: String(index + 1),
}))
const isProductionBuild = import.meta.env.PROD
const runFrameLook = isProductionBuild ? 'measured' : 'highlighted'
const runPanelChromePx = 88 + runWindowChromePx
const smallestFrameHeightPx = 480
const blockedStorageText =
  'This browser blocks site storage, so the results stay in this tab only and are gone when you close it. Export them to keep them.'

function frameHeightFor(windowHeight: number) {
  return Math.max(
    smallestFrameHeightPx,
    Math.min(benchViewport.height, Math.floor(windowHeight - runPanelChromePx)),
  )
}

function LibraryPicker() {
  const filter = technologyFilterFor(catalogIds)
  const picked = useTechnologySelection(filter)
  return (
    <fieldset className="space-y-2">
      <legend className="float-left text-sm leading-8 font-semibold">Libraries</legend>
      <div className="flex justify-end gap-1">
        <Button size="compact" variant="quiet" onClick={filter.showAll}>
          All
        </Button>
        <Button size="compact" variant="quiet" onClick={filter.showNone}>
          None
        </Button>
      </div>
      <ul className="clear-both grid grid-cols-1 gap-1 min-[30rem]:grid-cols-2 lg:grid-cols-4">
        {catalogIds.map((technology) => (
          <li key={technology}>
            <label
              data-tech={technology}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm hover:bg-surface-raised"
            >
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-accent"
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
      <p className="text-xs text-ink-muted">
        The same choice filters the results and the methodology pages.
      </p>
    </fieldset>
  )
}

type ScenarioPickerProps = {
  value: string
  onChange: (key: string) => void
}

function ScenarioPicker({ value, onChange }: ScenarioPickerProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">Scenario</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {labScenarios.map((planned) => (
          <label
            key={planned.key}
            className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border border-line p-3 has-checked:border-line-strong has-checked:bg-surface-raised has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name="lab-scenario"
              value={planned.key}
              checked={planned.key === value}
              onChange={() => onChange(planned.key)}
              className="mt-0.5 size-4 shrink-0 accent-accent"
            />
            <span className="grid gap-0.5">
              <span className="text-sm font-medium">{labScenarioTitle(planned)}</span>
              <span className="text-xs text-ink-muted">{labScenarioDetail(planned)}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="max-w-prose text-xs text-ink-muted">
        CPU ×1 only. The published CPU ×4 scenario slows the processor through the DevTools
        protocol, which only the <Code>pnpm bench</Code> driver can reach; a web page cannot slow
        itself down.
      </p>
    </fieldset>
  )
}

type QueueChoice = {
  scenarioKey: string
  repeats: number
}

type QueueFormProps = {
  choice: QueueChoice
  onChoose: (choice: QueueChoice) => void
  onStart: LabQueue['start']
}

function QueueForm({ choice, onChoose, onStart }: QueueFormProps) {
  const formRef = useRef<HTMLFormElement | null>(null)
  const { scenarioKey, repeats } = choice
  const technologies = useTechnologySelection(technologyFilterFor(catalogIds))
  const device = useDeviceDataset()
  const isStorageBlocked = device.status === 'ready' && device.storage === 'tab'
  const planned: PlannedScenario | undefined = findLabScenario(scenarioKey)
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
      tickets: labQueueOf(planned, technologies, repeats),
      technologies,
      frame: { width, height: frameHeightFor(window.innerHeight) },
    })
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-6">
      <LibraryPicker />
      <ScenarioPicker
        value={scenarioKey}
        onChange={(key) => onChoose({ ...choice, scenarioKey: key })}
      />
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Runs per cell</legend>
        <Segmented
          label="Runs per cell"
          options={repeatOptions}
          value={repeats}
          onChange={(count) => onChoose({ ...choice, repeats: count })}
        />
        <p className="text-xs text-ink-muted">
          A cell is one library at one scale. Even repeats run the cells in reverse order.
        </p>
      </fieldset>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4">
        {isStorageBlocked ? (
          <div role="note" className="basis-full text-sm text-warn">
            <p className="max-w-prose">{blockedStorageText}</p>
          </div>
        ) : null}
        <Button type="submit" variant="solid" disabled={!canStart}>
          {runCount === 0 ? 'Pick a library' : `Start ${runCountText(runCount)}`}
        </Button>
        <p className="text-sm text-ink-muted">
          {planned === undefined || runCount === 0
            ? 'No library is picked.'
            : `At least ${countText(leastMinutesOf(planned, runCount))} min.${isProductionBuild ? ' A new queue replaces the saved results of this device.' : ''}`}
        </p>
        {isProductionBuild ? null : (
          <p role="note" className="w-full text-sm text-warn">
            A development build plays the runs with render highlighting and saves nothing: the
            numbers of React's development mode are not measurements. Measure in a production build
            (<Code>pnpm build</Code>, then <Code>pnpm preview</Code>).
          </p>
        )}
      </div>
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

type RunPanelProps = {
  view: Extract<QueueView, { phase: 'preparing' | 'running' | 'saving' }>
  onStop: () => void
}

function RunPanel({ view, onStop }: RunPanelProps) {
  const frameBoxRef = useRef<HTMLDivElement | null>(null)
  const stopRef = useRef<HTMLButtonElement | null>(null)
  const ticket = view.phase === 'running' ? (view.tickets[view.index] ?? null) : null
  const runUrl = ticket === null ? null : labRunUrl(base, ticket, runFrameLook)
  const { frame } = view

  useEffect(() => {
    stopRef.current?.focus({ preventScroll: true })
    frameBoxRef.current?.scrollIntoView({ block: 'end', behavior: scrollBehavior() })
  }, [])

  return (
    <div className="space-y-3">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p role="status" className="min-w-0 truncate text-sm font-medium">
          {statusTextOf(view)}
        </p>
        <Button ref={stopRef} onClick={onStop} disabled={view.phase === 'saving'}>
          Stop
        </Button>
      </div>
      <RunWindow
        ref={frameBoxRef}
        address={runUrl === null ? null : `${window.location.host}${runUrl}`}
        frame={frame}
      >
        {ticket === null || runUrl === null ? null : (
          <iframe
            key={ticket.runId}
            data-lab-run=""
            src={runUrl}
            title={`Benchmark run ${ticket.runId}`}
            width={frame.width}
            height={frame.height}
            className="block border-0"
          />
        )}
      </RunWindow>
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

function QueueNotice({ result }: { result: QueueResult }) {
  const noticeRef = useRef<HTMLDivElement | null>(null)
  const isProblem =
    result.end.kind === 'failed' ||
    (result.save.kind !== 'saved' && result.save.kind !== 'notMeasured')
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
      className="grid scroll-mt-4 justify-items-start gap-2 rounded-lg border border-line bg-surface-raised p-3 text-sm outline-none focus-visible:outline-2 focus-visible:outline-focus sm:p-4"
    >
      <p className={result.end.kind === 'failed' ? 'font-medium text-bad' : 'font-medium'}>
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
  )
}

type OfferedQueueProps = {
  queue: LabQueue
  choice: QueueChoice
  onChoose: (choice: QueueChoice) => void
}

function OfferedQueue({ queue, choice, onChoose }: OfferedQueueProps) {
  const { view } = queue
  if (view.phase === 'preparing' || view.phase === 'running' || view.phase === 'saving') {
    return <RunPanel view={view} onStop={queue.stop} />
  }
  return (
    <div className="space-y-6">
      {view.phase === 'finished' ? <QueueNotice result={view.result} /> : null}
      <QueueForm choice={choice} onChoose={onChoose} onStart={queue.start} />
    </div>
  )
}

export function QueueSection({ queue }: { queue: LabQueue }) {
  const isDesktop = useMediaQuery('desktopPointer')
  const canOfferRuns = isDesktop || queue.isBusy
  const [choice, setChoice] = useState<QueueChoice>({
    scenarioKey: labScenarios[0]?.key ?? '',
    repeats: defaultRepeats,
  })
  return (
    <Section
      id="queue"
      title="Queue"
      lead="Each run plays the live board in a frame of this page, one library and scale at a time."
    >
      <div className="space-y-6">
        {canOfferRuns ? (
          <OfferedQueue queue={queue} choice={choice} onChoose={setChoice} />
        ) : (
          <p className="max-w-prose text-sm">
            Runs are offered on desktop browsers with a mouse or trackpad: a queue keeps the
            processor busy for many minutes, which phones and tablets slow down.
          </p>
        )}
        <LabMethod />
      </div>
    </Section>
  )
}
