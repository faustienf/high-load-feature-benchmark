import { createRoot } from 'react-dom/client'
import { createSchedule } from '../core/schedule.ts'
import { createBrowserHost } from '../harness/browserHost.ts'
import { createMeasure } from '../harness/measure.ts'
import { createMessenger, setBenchState } from '../harness/messenger.ts'
import type { RunErrorCode } from '../harness/protocol.ts'
import { watchFailures } from '../harness/failures.ts'
import { readPinnedCounts } from '../harness/pinnedCounts.ts'
import type { PinnedCounts } from '../harness/pinnedCounts.ts'
import type { TechnologyBindings } from '../kit/tech.ts'
import type { CatalogEntry } from '../technologies/catalog.ts'
import { FailurePanel } from './FailurePanel.tsx'
import { readEnvelopeHints, readRunnerPageParams } from './params.ts'
import { RunApp } from './RunApp.tsx'
import { createRunSession, describeError } from './runSession.ts'

const setupTitles: Readonly<Partial<Record<RunErrorCode, string>>> = {
  'bad-params': 'The run URL is not valid',
  'unknown-technology': 'There is no such library',
  'load-failed': 'The library failed to load',
}

function knownIds(catalog: readonly CatalogEntry[]) {
  return catalog.map((entry) => entry.meta.id).join(', ')
}

type LoadedTechnology = { bindings: TechnologyBindings; pinnedCounts: PinnedCounts | null }

async function loadTechnology(entry: CatalogEntry): Promise<LoadedTechnology> {
  const [bindings, counts] = await Promise.all([entry.loadBindings(), entry.loadCounts()])
  const pinnedCounts = counts === null ? null : readPinnedCounts(counts, entry.meta.id)
  return { bindings, pinnedCounts }
}

export async function mountRunnerPage(catalog: readonly CatalogEntry[]) {
  const container = document.getElementById('root')
  if (container === null) throw new Error('the runner page has no #root element')
  const root = createRoot(container)
  const hints = readEnvelopeHints(window.location.search)

  function failSetup(code: RunErrorCode, message: string) {
    createMessenger(hints)({ type: 'error', code, message })
    setBenchState('failed')
    root.render(
      <main className="p-4">
        <FailurePanel title={setupTitles[code] ?? 'The run failed'} message={message} />
      </main>,
    )
  }

  const parsed = readRunnerPageParams(window.location.search)
  if ('error' in parsed) {
    failSetup('bad-params', parsed.error.message)
    return
  }
  const { params } = parsed
  setBenchState('loading')

  const entry = catalog.find(({ meta }) => meta.id === params.technology)
  if (entry === undefined) {
    failSetup(
      'unknown-technology',
      `unknown library "${params.technology}"; known: ${knownIds(catalog)}`,
    )
    return
  }
  const host = createBrowserHost()
  const measure = createMeasure({ host, isHighlighting: params.highlight })
  const loaded = await loadTechnology(entry).catch((error: unknown) => {
    failSetup('load-failed', describeError(error))
    return null
  })
  if (loaded === null) return

  const schedule = createSchedule(params.scenario)
  const post = createMessenger({
    runId: params.runId,
    technology: entry.meta.id,
    mode: params.mode,
  })
  const session = createRunSession({
    params,
    meta: entry.meta,
    bindings: loaded.bindings,
    pinnedCounts: loaded.pinnedCounts,
    measure,
    schedule,
    host,
    post,
  })
  watchFailures(session.reportFailure)
  if (params.autostart) session.beginMount()
  else setBenchState('idle')
  root.render(<RunApp session={session} />)
}
