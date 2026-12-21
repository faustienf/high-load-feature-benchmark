import { useEffect, useRef, useState } from 'react'
import { keepDetailsOfPickedRun } from '../../analysis/detailsRun.ts'
import { harnessFailureOf, toMeasuredRun } from '../../analysis/runRecord.ts'
import { buildModeOf } from '../../harness/environment.ts'
import { probePage, probeSizes } from '../../harness/environmentProbe.ts'
import { isBenchMessage } from '../../harness/protocol.ts'
import type { LiveSample } from '../../harness/runner/sampleWindow.ts'
import type { HarnessSummary } from '../../harness/runner/summary.ts'
import { mapCells, withFailedRun, withRun } from '../../results/passBuilder.ts'
import type { MeasuredPass, Viewport } from '../../results/passTypes.ts'
import { playedScenarioProblemOf, runTimeoutMsOf } from '../../results/runQueue.ts'
import type { PlayedScenario, RunTicket } from '../../results/runQueue.ts'
import { validateRunPass } from '../../results/validatePass.ts'
import { saveDevicePass } from '../data/deviceDataset.ts'
import { showDevicePass } from '../data/deviceDatasetState.ts'
import { technologyMetas } from '../../technologies/metas.ts'
import { readBrowserIdentity } from './browserIdentity.ts'
import { runPassHeaderOf } from './runPass.ts'
import { thisBuild } from './thisBuild.ts'

export type QueueRequest = {
  tickets: readonly RunTicket[]
  technologies: readonly string[]
  frame: Viewport
}

export type QueueEnd =
  | { kind: 'done' }
  | { kind: 'stopped' }
  | { kind: 'failed'; message: string; ticket: RunTicket | null }

export type QueueSave =
  | { kind: 'saved'; pass: MeasuredPass }
  | { kind: 'empty' }
  | { kind: 'rejected'; message: string }
  | { kind: 'unsaved'; pass: MeasuredPass }
  | { kind: 'notMeasured' }

export type QueueResult = {
  end: QueueEnd
  finishedRuns: number
  total: number
  save: QueueSave
}

export type QueueView =
  | { phase: 'idle' }
  | { phase: 'preparing'; total: number; frame: Viewport }
  | { phase: 'running'; tickets: readonly RunTicket[]; index: number; frame: Viewport }
  | { phase: 'saving'; total: number; finishedRuns: number; frame: Viewport }
  | { phase: 'finished'; result: QueueResult }

export type RunQueue = {
  view: QueueView
  isBusy: boolean
  start: (request: QueueRequest) => void
  stop: () => void
}

type Session = {
  request: QueueRequest
  index: number
  pass: MeasuredPass | null
  samples: LiveSample[]
  played: PlayedScenario | null
  finishedRuns: number
  isOver: boolean
  timer: number | null
}

const idle: QueueView = { phase: 'idle' }
const isDevelopmentBuild = buildModeOf() === 'development'
const millisecondsPerSecond = 1000

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function packagesOf(technology: string) {
  return technologyMetas.find((meta) => meta.id === technology)?.packages ?? []
}

function cellOf(ticket: RunTicket) {
  return { scenario: ticket.scenario, scale: ticket.scale, technology: ticket.technology }
}

function isBusyPhase(view: QueueView) {
  return view.phase === 'preparing' || view.phase === 'running' || view.phase === 'saving'
}

async function headerFor(request: QueueRequest) {
  const [probe, identity] = await Promise.all([probePage(probeSizes), readBrowserIdentity()])
  if (identity.browser === null) {
    throw new Error('this browser does not tell its name and version, which a pass records')
  }
  const header = runPassHeaderOf({
    facts: thisBuild,
    buildMode: buildModeOf(),
    browser: identity.browser,
    os: identity.os,
    probe,
    frame: request.frame,
    technologies: request.technologies,
    packagesOf,
    startedAt: new Date(),
  })
  const pass: MeasuredPass = { ...header, scenarios: [] }
  validateRunPass(pass)
  return pass
}

async function saveSession(session: Session): Promise<QueueSave> {
  if (isDevelopmentBuild) return { kind: 'notMeasured' }
  if (session.pass === null || session.finishedRuns === 0) return { kind: 'empty' }
  let pass: MeasuredPass
  try {
    validateRunPass(session.pass)
    pass = mapCells(session.pass, keepDetailsOfPickedRun)
    validateRunPass(pass)
  } catch (error) {
    return { kind: 'rejected', message: messageOf(error) }
  }
  const storage = await saveDevicePass(pass)
  showDevicePass(pass, storage)
  return storage === 'browser' ? { kind: 'saved', pass } : { kind: 'unsaved', pass }
}

function ticketAt(session: Session) {
  return session.request.tickets[session.index] ?? null
}

function clearRunTimer(session: Session) {
  if (session.timer !== null) window.clearTimeout(session.timer)
  session.timer = null
}

export function useRunQueue(): RunQueue {
  const [view, setView] = useState<QueueView>(idle)
  const sessionRef = useRef<Session | null>(null)
  const isBusy = isBusyPhase(view)

  function end(session: Session, queueEnd: QueueEnd) {
    if (session.isOver) return
    session.isOver = true
    clearRunTimer(session)
    const { tickets, frame } = session.request
    setView({ phase: 'saving', total: tickets.length, finishedRuns: session.finishedRuns, frame })
    void saveSession(session).then((save) => {
      setView({
        phase: 'finished',
        result: { end: queueEnd, finishedRuns: session.finishedRuns, total: tickets.length, save },
      })
    })
  }

  function fail(session: Session, message: string) {
    const hasRunStarted = isDevelopmentBuild || session.pass !== null
    const ticket = hasRunStarted ? ticketAt(session) : null
    if (ticket !== null && session.pass !== null) {
      session.pass = withFailedRun(session.pass, cellOf(ticket), new Date().toISOString())
    }
    end(session, { kind: 'failed', message, ticket })
  }

  function runAt(session: Session, index: number) {
    clearRunTimer(session)
    session.index = index
    session.samples = []
    session.played = null
    const { tickets, frame } = session.request
    const ticket = ticketAt(session)
    if (ticket === null) {
      end(session, { kind: 'done' })
      return
    }
    const timeoutMs = runTimeoutMsOf(ticket)
    session.timer = window.setTimeout(() => {
      fail(session, `the run sent no done message within ${timeoutMs / millisecondsPerSecond} s`)
    }, timeoutMs)
    setView({ phase: 'running', tickets, index, frame })
  }

  function finishRun(session: Session, ticket: RunTicket, summary: HarnessSummary) {
    const played = session.played
    const problem = playedScenarioProblemOf(ticket, played) ?? harnessFailureOf(summary)
    if (problem !== null || played === null) {
      fail(session, problem ?? 'the run played no scenario')
      return
    }
    if (session.pass !== null) {
      const measuredAt = new Date().toISOString()
      const run = toMeasuredRun(summary, session.samples, played, measuredAt)
      session.pass = withRun(session.pass, cellOf(ticket), run, measuredAt)
    }
    session.finishedRuns += 1
    runAt(session, session.index + 1)
  }

  function onMessage(event: MessageEvent) {
    const session = sessionRef.current
    if (session === null || session.isOver || event.origin !== window.location.origin) return
    const ticket = ticketAt(session)
    const message: unknown = event.data
    if (ticket === null || !isBenchMessage(message, { runId: ticket.runId })) return
    if (message.type === 'ready') session.played = message.scenario
    else if (message.type === 'sample') session.samples.push(message.sample)
    else if (message.type === 'done') finishRun(session, ticket, message.summary)
    else if (message.type === 'error') fail(session, `${message.code}: ${message.message}`)
  }

  useEffect(() => {
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  })

  useEffect(() => {
    if (!isBusy) return
    const keepPage = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', keepPage)
    return () => window.removeEventListener('beforeunload', keepPage)
  }, [isBusy])

  useEffect(
    () => () => {
      const session = sessionRef.current
      if (session === null) return
      session.isOver = true
      clearRunTimer(session)
    },
    [],
  )

  function start(request: QueueRequest) {
    if (isBusy || request.tickets.length === 0) return
    const session: Session = {
      request,
      index: 0,
      pass: null,
      samples: [],
      played: null,
      finishedRuns: 0,
      isOver: false,
      timer: null,
    }
    sessionRef.current = session
    if (isDevelopmentBuild) {
      runAt(session, 0)
      return
    }
    setView({ phase: 'preparing', total: request.tickets.length, frame: request.frame })
    headerFor(request).then(
      (pass) => {
        if (session.isOver) return
        session.pass = pass
        runAt(session, 0)
      },
      (error: unknown) => fail(session, messageOf(error)),
    )
  }

  function stop() {
    const session = sessionRef.current
    if (session !== null && !session.isOver) end(session, { kind: 'stopped' })
  }

  return { view, isBusy, start, stop }
}
