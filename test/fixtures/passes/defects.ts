import { getAppSize } from '../../../src/core/appLoad.ts'
import { currentVersions } from '../../../src/results/versions.ts'

type JsonKey = string | number
type JsonContainer = Record<JsonKey, unknown>

export type PassDefect = {
  defect: string
  inject(json: unknown): void
  path: string
  message: string
}

const firstRun = ['scenarios', 0, 'resultsByScale', '1', 'reference', 'runs', 0] as const
const firstRunPath = 'pass.scenarios[0].resultsByScale["1"].reference.runs[0]'
const slowedRun = ['scenarios', 1, 'resultsByScale', '1', 'reference', 'runs', 0] as const
const slowedRunPath = 'pass.scenarios[1].resultsByScale["1"].reference.runs[0]'
const runEnvironment = [...firstRun, 'details', 'summary', 'environment'] as const
const runEnvironmentPath = `${firstRunPath}.details.summary.environment`
const posixHomePath = ['', 'Users', 'sam', 'passes'].join('/')
const windowsHomePath = 'C:\\Users\\sam\\bench'
const networkPath = '\\\\fileserver\\share'

function containerAt(json: unknown, path: readonly JsonKey[]): JsonContainer {
  const found = path.reduce<unknown>((node, key) => (node as JsonContainer)[key], json)
  if (typeof found !== 'object' || found === null) {
    throw new Error(`nothing to edit at ${path.join('/')}`)
  }
  return found as JsonContainer
}

function set(path: readonly JsonKey[], key: JsonKey, value: unknown) {
  return (json: unknown) => {
    containerAt(json, path)[key] = value
  }
}

function remove(path: readonly JsonKey[], key: JsonKey) {
  return (json: unknown) => {
    delete containerAt(json, path)[key]
  }
}

function append(path: readonly JsonKey[], value: unknown) {
  return (json: unknown) => {
    const list = containerAt(json, path)
    if (!Array.isArray(list)) throw new Error(`${path.join('/')} is not a list`)
    list.push(value)
  }
}

function fileRunsOf(scenarioIndex: number, scale: string, scenarioKey: string) {
  return (json: unknown) => {
    const cells = containerAt(json, ['scenarios', scenarioIndex, 'resultsByScale', scale])
    for (const cell of Object.values(cells)) {
      for (const run of (cell as { runs: JsonContainer[] }).runs) run.scenarioKey = scenarioKey
    }
  }
}

function both(...injections: readonly ((json: unknown) => void)[]) {
  return (json: unknown) => {
    for (const inject of injections) inject(json)
  }
}

export const passDefects: readonly PassDefect[] = [
  {
    defect: 'an environment key outside the allowlist',
    inject: set(['environment'], 'hostname', 'build-box'),
    path: 'pass.environment.hostname',
    message: 'unknown key',
  },
  {
    defect: 'an environment key left out',
    inject: remove(['environment'], 'rafHz'),
    path: 'pass.environment.rafHz',
    message: 'missing',
  },
  {
    defect: 'a browser flag the driver never passes',
    inject: append(['environment', 'flags'], '--user-data-dir=profile'),
    path: 'pass.environment.flags[6]',
    message: 'unknown browser flag "--user-data-dir=profile"',
  },
  {
    defect: 'a browser without its version',
    inject: set(['environment'], 'browser', 'Chrome'),
    path: 'pass.environment.browser',
    message: 'expected a browser name and version such as "Chrome 143.0.7499.40", got "Chrome"',
  },
  {
    defect: 'an absolute home path',
    inject: set([], 'note', `Copied from ${posixHomePath}`),
    path: 'pass.note',
    message: 'contains an absolute home path',
  },
  {
    defect: 'a Windows home path',
    inject: set([], 'label', windowsHomePath),
    path: 'pass.label',
    message: 'contains an absolute home path',
  },
  {
    defect: 'a host name',
    inject: set([], 'label', 'Measured on build-box.local'),
    path: 'pass.label',
    message: 'contains a host name, an address or a URL',
  },
  {
    defect: 'a network address',
    inject: set(['environment'], 'cpuModel', 'Apple M2 10.0.0.12'),
    path: 'pass.environment.cpuModel',
    message: 'contains a host name, an address or a URL',
  },
  {
    defect: 'a network address shaped like a browser version outside the browser field',
    inject: set(['environment'], 'os', 'Desk 10.0.0.12'),
    path: 'pass.environment.os',
    message: 'contains a host name, an address or a URL',
  },
  {
    defect: 'a home folder without a trailing slash',
    inject: set(['libraries', 'zustand'], 'zustand', '/Users'),
    path: 'pass.libraries.zustand.zustand',
    message: 'contains an absolute home path',
  },
  {
    defect: 'a Windows home folder without a trailing backslash',
    inject: set([...firstRun, 'mismatches'], 0, 'read C:\\Users'),
    path: `${firstRunPath}.mismatches[0]`,
    message: 'contains an absolute home path',
  },
  {
    defect: 'a network share path',
    inject: set([], 'label', `Copied from ${networkPath}`),
    path: 'pass.label',
    message: 'contains a network path',
  },
  {
    defect: 'a fully qualified domain name',
    inject: set([], 'note', 'Measured on build-box.example.com'),
    path: 'pass.note',
    message: 'contains a host name, an address or a URL',
  },
  {
    defect: 'an IPv6 address',
    inject: set([...firstRun, 'details', 'summary', 'mismatches'], 0, 'sent from fe80::1'),
    path: `${firstRunPath}.details.summary.mismatches[0]`,
    message: 'contains a host name, an address or a URL',
  },
  {
    defect: 'a draft',
    inject: set(['source'], 'isDraft', true),
    path: 'pass.source.isDraft',
    message:
      'a draft pass (measured from a dirty or commit-less tree) is never accepted in results/passes',
  },
  {
    defect: 'a pass without a commit that is not a draft',
    inject: set(['source'], 'commit', null),
    path: 'pass.source',
    message: 'a pass without a commit must be marked as a draft',
  },
  {
    defect: 'a short commit',
    inject: set(['source'], 'commit', '0123456'),
    path: 'pass.source.commit',
    message: 'expected a full commit SHA of 40 or 64 hex digits, got "0123456"',
  },
  {
    defect: 'a workload version this checkout does not know',
    inject: set(['versions'], 'workload', currentVersions.workload + 1),
    path: 'pass.versions.workload',
    message: `unknown version ${currentVersions.workload + 1}, this checkout knows 1 to ${currentVersions.workload}`,
  },
  {
    defect: 'an unknown schema version',
    inject: set([], 'schemaVersion', 3),
    path: 'pass.schemaVersion',
    message: 'expected 1 or 2, got 3',
  },
  {
    defect: 'a malformed workload fingerprint',
    inject: set([], 'workloadFingerprint', 'abc'),
    path: 'pass.workloadFingerprint',
    message: 'expected sha256: and 64 hex digits, got "abc"',
  },
  {
    defect: 'a development build',
    inject: set(['build'], 'mode', 'development'),
    path: 'pass.build.mode',
    message: 'a measured pass needs a production build, got "development"',
  },
  {
    defect: 'a run from another browser setup',
    inject: set(runEnvironment, 'isPreciseMemoryInfo', false),
    path: `${runEnvironmentPath}.isPreciseMemoryInfo`,
    message:
      'differs from the pass environment: one machine, one browser and one set of flags per pass',
  },
  {
    defect: 'a run with render highlighting',
    inject: set(runEnvironment, 'isHighlighting', true),
    path: `${runEnvironmentPath}.isHighlighting`,
    message: 'a run with render highlighting is not a measurement',
  },
  {
    defect: 'a run of another scale',
    inject: set(firstRun, 'scheduled', 14163),
    path: `${firstRunPath}.scheduled`,
    message: '14163 events come from another scenario: this one schedules 11614 at scale 1',
  },
  {
    defect: 'a run of another user count with the same schedule',
    inject: set(firstRun, 'scenarioKey', 'users-100-cpu-1'),
    path: `${firstRunPath}.scenarioKey`,
    message: 'the run played users-100-cpu-1, not the users-400-cpu-1 scenario it is filed under',
  },
  {
    defect: 'a CPU ×1 run filed under CPU ×4',
    inject: set(slowedRun, 'scenarioKey', 'users-400-cpu-1'),
    path: `${slowedRunPath}.scenarioKey`,
    message: 'the run played users-400-cpu-1, not the users-400-cpu-4 scenario it is filed under',
  },
  {
    defect: 'a run without the scenario it played',
    inject: remove(firstRun, 'scenarioKey'),
    path: `${firstRunPath}.scenarioKey`,
    message: 'missing',
  },
  {
    defect: 'run details of another scale',
    inject: set([...firstRun, 'details', 'summary'], 'app', getAppSize(2)),
    path: `${firstRunPath}.details.summary.app`,
    message: 'the app size does not belong to scale 1',
  },
  {
    defect: 'a scenario in fractional seconds',
    inject: set(['scenarios', 1, 'scenario'], 'durationMs', 2500),
    path: 'pass.scenarios[1].scenario.durationMs',
    message: 'expected whole seconds',
  },
  {
    defect: 'a scenario larger than the runner page allows',
    inject: set(['scenarios', 1, 'scenario'], 'userCount', 100_000),
    path: 'pass.scenarios[1].scenario.userCount',
    message: 'expected 1 to 6400, got 100000',
  },
  {
    defect: 'a repeated scenario',
    inject: (json) => {
      const scenarios = containerAt(json, ['scenarios'])
      scenarios[1] = scenarios[0]
    },
    path: 'pass.scenarios[1].scenario',
    message: 'repeats the scenario of scenarios[0]',
  },
  {
    defect: 'a slowed scenario without its measured CPU ratio',
    inject: remove(['environment', 'cpuRatios'], '4'),
    path: 'pass.environment.cpuRatios',
    message: 'no measured CPU ratio for the CPU ×4 scenario',
  },
  {
    defect: 'a CPU ratio outside the tolerance',
    inject: set(['environment', 'cpuRatios'], '4', 2.5),
    path: 'pass.environment.cpuRatios["4"]',
    message: 'the measured slowdown ×2.5 is outside ±25% of ×4',
  },
  {
    defect: 'a CPU ratio without a scenario',
    inject: set(['environment', 'cpuRatios'], '2', 2),
    path: 'pass.environment.cpuRatios["2"]',
    message: 'no scenario of this pass runs at CPU ×2',
  },
  {
    defect: 'a Run page pass at CPU ×4',
    inject: both(set([], 'harness', 'lab'), set(['environment'], 'flags', [])),
    path: 'pass.scenarios[1].scenario.cpuSlowdown',
    message: 'a Run page pass runs at CPU ×1 only: a slowdown needs the CDP driver of pnpm bench',
  },
  {
    defect: 'a bench pass that is not cross-origin isolated',
    inject: set(['environment'], 'crossOriginIsolated', false),
    path: 'pass.environment.crossOriginIsolated',
    message: 'pnpm bench serves the runner page cross-origin isolated (COOP and COEP)',
  },
  {
    defect: 'a bench pass without the bench flags',
    inject: set(['environment'], 'flags', ['--headless']),
    path: 'pass.environment.flags',
    message: 'misses the bench flag --js-flags=--expose-gc',
  },
  {
    defect: 'a harness this schema does not know',
    inject: set([], 'harness', 'legacy-poc'),
    path: 'pass.harness',
    message: 'expected one of bench, bench-iframe, lab, got "legacy-poc"',
  },
]

export const publishedPlaceDefects: readonly PassDefect[] = [
  {
    defect: 'a Run page pass',
    inject: both(
      set([], 'harness', 'lab'),
      set(['environment'], 'flags', []),
      set(['environment'], 'cpuRatios', {}),
      remove(['scenarios'], 1),
    ),
    path: 'pass.harness',
    message:
      'results/passes takes only pnpm bench passes, not lab: a pass measured on the Run page stays in its browser and a bench-iframe pass is an experiment',
  },
  {
    defect: 'an iframe experiment',
    inject: set([], 'harness', 'bench-iframe'),
    path: 'pass.harness',
    message:
      'results/passes takes only pnpm bench passes, not bench-iframe: a pass measured on the Run page stays in its browser and a bench-iframe pass is an experiment',
  },
  {
    defect: 'a phone viewport experiment',
    inject: set(['environment'], 'viewport', { width: 390, height: 844 }),
    path: 'pass.environment.viewport',
    message: 'results/passes takes the 1040x760 viewport only; 390x844 is an experiment',
  },
  {
    defect: 'a custom scenario',
    inject: both(
      set(['scenarios', 1, 'scenario'], 'userCount', 399),
      fileRunsOf(1, '1', 'users-399-cpu-4'),
    ),
    path: 'pass.scenarios[1].scenario',
    message: 'results/passes takes the published scenarios only, not users-399-cpu-4',
  },
  {
    defect: 'a scale outside the published scenario',
    inject: (json) => {
      const scenario = containerAt(json, ['scenarios', 1, 'scenario'])
      scenario.userCount = 100
      scenario.cpuSlowdown = 1
      containerAt(json, ['environment']).cpuRatios = {}
      const results = containerAt(json, ['scenarios', 1, 'resultsByScale'])
      results['2'] = structuredClone(containerAt(json, ['scenarios', 0, 'resultsByScale', '2']))
      fileRunsOf(1, '1', 'users-100-cpu-1')(json)
      fileRunsOf(1, '2', 'users-100-cpu-1')(json)
    },
    path: 'pass.scenarios[1].resultsByScale["2"]',
    message: 'scale 2 is not part of the published users-100-cpu-1 scenario',
  },
]
