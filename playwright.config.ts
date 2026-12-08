import { createServer } from 'node:net'
import { availableParallelism } from 'node:os'
import { defineConfig } from '@playwright/test'
import { libraryTimerTag, realtimeOnlyVariable } from './e2e/gatePlan.ts'
import { realtimeOnlyCatalogIds } from './scripts/tech/loadMetas.ts'

const previewHost = '127.0.0.1'
const mostWorkers = 4
const deadlineTag = /@deadline/
const siteSpecs = 'site/**/*.e2e.ts'
const libraryTimerRuns = new RegExp(libraryTimerTag)
const previewPortVariable = 'STATE_BENCH_PREVIEW_PORT'

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.unref()
    probe.on('error', reject)
    probe.listen(0, previewHost, () => {
      const address = probe.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      probe.close(() => resolve(port))
    })
  })
}

process.env[previewPortVariable] ??= String(await findFreePort())
process.env[realtimeOnlyVariable] ??= (await realtimeOnlyCatalogIds()).join(',')
const previewOrigin = `http://${previewHost}:${process.env[previewPortVariable]}`

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  workers: Math.max(1, Math.min(mostWorkers, Math.floor(availableParallelism() / 2))),
  fullyParallel: true,
  forbidOnly: true,
  timeout: 120_000,
  reporter: 'list',
  use: {
    baseURL: previewOrigin,
    channel: 'chrome',
    viewport: { width: 1040, height: 760 },
    colorScheme: 'light',
    launchOptions: {
      args: [
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--disable-backgrounding-occluded-windows',
      ],
    },
  },
  projects: [
    { name: 'deadline', grep: deadlineTag, testIgnore: siteSpecs, workers: 1 },
    {
      name: 'counts',
      grepInvert: [deadlineTag, libraryTimerRuns],
      testIgnore: siteSpecs,
      dependencies: ['deadline'],
    },
    {
      name: 'library-timer',
      grep: libraryTimerRuns,
      testIgnore: siteSpecs,
      workers: 1,
      dependencies: ['counts'],
    },
    {
      name: 'site',
      testMatch: siteSpecs,
      dependencies: ['deadline', 'counts', 'library-timer'],
    },
  ],
  webServer: {
    command: `pnpm exec vite preview --host ${previewHost} --port ${process.env[previewPortVariable]} --strictPort`,
    url: `${previewOrigin}/run/`,
    reuseExistingServer: false,
  },
})
