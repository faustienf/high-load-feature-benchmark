import { SiteShell } from '../shell/SiteShell.tsx'
import { Note } from '../ui/Note.tsx'
import { PageTitle } from '../ui/PageTitle.tsx'
import { useMediaQuery } from '../ui/useMediaQuery.ts'
import { DeviceSection } from './DeviceSection.tsx'
import { QueueSection } from './QueueSection.tsx'
import { useRunQueue } from './useRunQueue.ts'

const comparability =
  'Numbers of this device compare only with each other: another machine, the runner page in a frame of this page and no browser flags set them apart from the published pass.'

function RunHero({ canRun }: { canRun: boolean }) {
  return (
    <section aria-labelledby="run-title" className="space-y-3 sm:space-y-4">
      <div className="space-y-1.5 sm:space-y-2">
        <PageTitle id="run-title">
          {canRun ? 'Run the benchmark on this device' : 'The benchmark runs on desktop browsers'}
        </PageTitle>
        <p className="max-w-[68ch] text-[0.9375rem] leading-7 text-ink-muted">
          {canRun
            ? 'Pick libraries and a scenario, and this page plays them one run at a time. The results stay in this browser as This device, which the results page shows instead of the published pass when you pick This device.'
            : 'Open this page on a desktop browser to run the benchmark there. Here you can import a dataset you exported on a desktop browser and see it on the results page under This device.'}
        </p>
      </div>
      <Note tone="caveat" className="max-w-3xl">
        <p>{comparability}</p>
      </Note>
    </section>
  )
}

export function RunPage() {
  const queue = useRunQueue()
  const canRun = useMediaQuery('desktopPointer') || queue.isBusy
  return (
    <SiteShell page="run">
      <div className="space-y-4 sm:space-y-6">
        <RunHero canRun={canRun} />
        <QueueSection queue={queue} />
        <DeviceSection isBusy={queue.isBusy} canRun={canRun} />
      </div>
    </SiteShell>
  )
}
