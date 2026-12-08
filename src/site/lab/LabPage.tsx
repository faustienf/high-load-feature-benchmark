import { SiteShell } from '../shell/SiteShell.tsx'
import { useMediaQuery } from '../ui/useMediaQuery.ts'
import { DeviceSection } from './DeviceSection.tsx'
import { QueueSection } from './QueueSection.tsx'
import { useLabQueue } from './useLabQueue.ts'

const comparability =
  'Numbers of this device compare only with each other: another machine, a frame of this page and no browser flags set them apart from the published pass.'

function LabHero({ canRun }: { canRun: boolean }) {
  return (
    <section aria-labelledby="lab-title" className="space-y-1.5 sm:space-y-3">
      <h1
        id="lab-title"
        className="max-w-3xl text-xl font-semibold tracking-tight text-balance sm:text-3xl lg:text-4xl"
      >
        {canRun ? 'Run the benchmark on this device' : 'The benchmark runs on desktop browsers'}
      </h1>
      <p className="max-w-prose text-sm text-ink-muted sm:text-lg">
        {canRun
          ? 'Pick libraries and a scenario, and this page plays them one run at a time. The results stay in this browser as This device, which the results page shows instead of the published pass when you pick This device.'
          : 'Open this page on a desktop browser to run the benchmark there. Here you can import a dataset you exported on a desktop browser and see it on the results page under This device.'}{' '}
        {comparability}
      </p>
    </section>
  )
}

export function LabPage() {
  const queue = useLabQueue()
  const canRun = useMediaQuery('desktopPointer') || queue.isBusy
  return (
    <SiteShell page="lab">
      <div className="space-y-4 sm:space-y-8">
        <LabHero canRun={canRun} />
        <QueueSection queue={queue} />
        <DeviceSection isBusy={queue.isBusy} canRun={canRun} />
      </div>
    </SiteShell>
  )
}
