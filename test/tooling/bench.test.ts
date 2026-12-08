import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { gateUrlOf, runUrlOf } from '../../scripts/bench/runUrls.ts'
import { measuredEnvironmentOf } from '../../scripts/bench/machine.ts'
import { cpuModelText } from '../../scripts/bench/machine.ts'
import {
  defaultOut,
  defaultViewport,
  isExperiment,
  nestedOutRefusalOf,
  parseBenchOptions,
  publishingRefusalOf,
} from '../../scripts/bench/options.ts'
import type { BenchOptions } from '../../scripts/bench/options.ts'
import { measuredHeaderOf, passIdOf, passLabelOf } from '../../scripts/bench/passHeader.ts'
import { calibrateIterations, judgeSentinel, sentinelLoop } from '../../scripts/bench/sentinel.ts'
import { decideSource, isSameTree, readTreeState } from '../../scripts/bench/source.ts'
import { harnessFailureOf } from '../../src/analysis/runRecord.ts'
import { probePage, probeSizes } from '../../src/harness/environmentProbe.ts'
import type { PageProbe } from '../../src/harness/environmentProbe.ts'
import { librariesOf } from '../../src/results/libraries.ts'
import { playedScenarioProblemOf, runQueueOf, runTimeoutMsOf } from '../../src/results/runQueue.ts'
import { readRunPageParams } from '../../src/run/params.ts'
import { benchChromeFlags, headlessFlag } from '../../src/results/environment.ts'
import { publishedScenarioSet } from '../../src/results/scenarioSet.ts'
import { validatePass } from '../../src/results/validatePass.ts'

const catalog = ['jotai', 'reatom', 'reference', 'zustand']
const runIdPattern = /^[A-Za-z0-9-]{1,64}$/

function optionsOf(...argv: string[]): BenchOptions {
  const parsed = parseBenchOptions(argv, catalog)
  if (!('options' in parsed)) throw new Error(`not parsed: ${JSON.stringify(parsed)}`)
  return parsed.options
}

function errorOf(...argv: string[]) {
  const parsed = parseBenchOptions(argv, catalog)
  return 'error' in parsed ? parsed.error : null
}

const probe: PageProbe = {
  timeReadings: [1, 1.005, 1.01, 1.02],
  frameTimes: Array.from({ length: 61 }, (_, index) => index * (1000 / 60)),
  devicePixelRatio: 2,
  viewport: { width: 1040, height: 760 },
  crossOriginIsolated: true,
  isGcExposed: true,
  isPreciseMemoryInfo: true,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('bench options', () => {
  it('measures every technology on the published scenarios three times by default', () => {
    const options = optionsOf()
    expect(options).toMatchObject({
      technologies: catalog,
      repeats: 3,
      out: defaultOut,
      allowDirty: false,
      frame: 'top',
      viewport: defaultViewport,
      headed: false,
      label: null,
    })
    expect(options.plan).toEqual(publishedScenarioSet)
    expect(isExperiment(options)).toBe(false)
  })

  it('picks technologies, published scenarios, CPU slowdowns and repeats', () => {
    const options = optionsOf(
      '--tech',
      'reatom,zustand',
      '--scenario',
      'users-400-cpu-1,users-400-cpu-4,users-100-cpu-1',
      '--cpu',
      '4',
      '--repeats',
      '5',
      '--out',
      'scratch/passes',
    )
    expect(options.technologies).toEqual(['reatom', 'zustand'])
    expect(options.plan.map(({ key }) => key)).toEqual(['users-400-cpu-4'])
    expect(options.repeats).toBe(5)
    expect(options.out).toBe('scratch/passes')
  })

  it('builds the smallest custom scenario at each CPU slowdown', () => {
    const options = optionsOf(
      '--tech',
      'reference',
      '--users',
      '1',
      '--seconds',
      '1',
      '--scales',
      '2,1',
      '--cpu',
      '1,4',
      '--repeats',
      '1',
      '--allow-dirty',
    )
    expect(options.plan).toEqual([
      {
        key: 'users-1-cpu-1-1s-rate-50-500',
        scenario: {
          durationMs: 1000,
          startScoreRate: 50,
          endScoreRate: 500,
          userCount: 1,
          cpuSlowdown: 1,
        },
        scales: [1, 2],
      },
      {
        key: 'users-1-cpu-4-1s-rate-50-500',
        scenario: {
          durationMs: 1000,
          startScoreRate: 50,
          endScoreRate: 500,
          userCount: 1,
          cpuSlowdown: 4,
        },
        scales: [1, 2],
      },
    ])
    expect(options.allowDirty).toBe(true)
  })

  it('takes the experiment switches', () => {
    const options = optionsOf(
      '--frame',
      'iframe',
      '--viewport',
      '390x844',
      '--headed',
      '--label',
      'Test',
    )
    expect(options).toMatchObject({
      frame: 'iframe',
      viewport: { width: 390, height: 844 },
      headed: true,
      label: 'Test',
    })
    expect(isExperiment(options)).toBe(true)
    expect(isExperiment({ frame: 'top', viewport: { width: 390, height: 844 } })).toBe(true)
  })

  it.each([
    [['--fast'], 'unknown option --fast'],
    [['--tech'], '--tech needs a value'],
    [['--tech', 'mobx'], '--tech: no technology mobx; known: jotai, reatom, reference, zustand'],
    [['--repeats', '0'], '--repeats must be a whole number from 1 to 10, got "0"'],
    [['--repeats', '11'], '--repeats must be a whole number from 1 to 10, got "11"'],
    [['--users', '6401'], '--users must be a whole number from 1 to 6400, got "6401"'],
    [['--seconds', '1.5'], '--seconds must be a whole number from 1 to 300, got "1.5"'],
    [['--scales', '1,5'], '--scales must be a whole number from 1 to 4, got "5"'],
    [['--cpu', '4,4'], '--cpu repeats an item'],
    [
      ['--scenario', 'users-400-cpu-1', '--users', '10'],
      '--scenario cannot be mixed with --users, --seconds, --rate, --scales',
    ],
    [['--scenario', 'users-100-cpu-1', '--cpu', '4'], '--cpu leaves none of the chosen scenarios'],
    [
      ['--scenario', 'users-50-cpu-1'],
      '--scenario: no published scenario users-50-cpu-1; known: users-400-cpu-1, users-100-cpu-1, users-1600-cpu-1, users-400-cpu-4',
    ],
    [['--frame', 'popup'], '--frame must be top or iframe, got popup'],
    [['--viewport', '390'], '--viewport must be <width>x<height> in pixels, got "390"'],
    [['--out', 'a', '--out', 'b'], '--out is given twice'],
  ])('rejects %j', (argv, message) => {
    expect(errorOf(...argv)).toBe(message)
  })

  it('answers --help without other checks', () => {
    expect(parseBenchOptions(['--help', '--fast'], catalog)).toEqual({
      error: 'unknown option --fast',
    })
    expect(parseBenchOptions(['--help'], catalog)).toEqual({ help: true })
  })
})

describe('publishing into results/passes', () => {
  it('takes the published scenarios at the default viewport from a clean tree', () => {
    expect(publishingRefusalOf(optionsOf(), 'results/passes')).toBeNull()
    expect(
      publishingRefusalOf(optionsOf('--scenario', 'users-100-cpu-1'), 'results/passes'),
    ).toBeNull()
  })

  it.each([
    [['--allow-dirty'], 'a draft never goes into results/passes'],
    [['--frame', 'iframe'], 'an experiment (--frame iframe or --viewport) never goes into'],
    [['--viewport', '390x844'], 'an experiment (--frame iframe or --viewport) never goes into'],
    [
      ['--users', '1', '--seconds', '1'],
      'a custom scenario (users-1-cpu-1-1s-rate-50-500, scales 1)',
    ],
    [['--users', '100', '--scales', '1,2'], 'a custom scenario (users-100-cpu-1, scales 1, 2)'],
  ])('refuses %j before measuring', (argv, refusal) => {
    expect(publishingRefusalOf(optionsOf(...argv), 'results/passes')).toContain(refusal)
  })

  it('refuses an --out inside results/passes and takes the folder itself or a scratch dir', () => {
    const base = mkdtempSync(join(tmpdir(), 'bench-out-'))
    try {
      const passes = join(base, 'results', 'passes')
      mkdirSync(passes, { recursive: true })
      const link = join(base, 'linked')
      symlinkSync(passes, link)
      expect(nestedOutRefusalOf(passes)).toBeNull()
      expect(nestedOutRefusalOf(link)).toBeNull()
      expect(nestedOutRefusalOf(join(base, 'scratch'))).toBeNull()
      for (const out of [
        join(passes, 'sub'),
        join(passes, '.staging-x'),
        join(base, 'Results', 'Passes', 'sub', 'deeper'),
        join(link, 'sub'),
      ]) {
        expect(nestedOutRefusalOf(out), out).toContain('--out is inside a results/passes folder')
      }
    } finally {
      rmSync(base, { recursive: true, force: true })
    }
  })
})

describe('run queue', () => {
  const plan = publishedScenarioSet.filter(({ key }) => key === 'users-400-cpu-1')

  it('runs every cell once per repeat and even repeats in reverse order', () => {
    const queue = runQueueOf(plan, ['reatom', 'zustand'], 3)
    const cellsOf = (repeat: number) =>
      queue
        .filter((ticket) => ticket.repeat === repeat)
        .map(({ scale, technology }) => `${scale}:${technology}`)
    expect(cellsOf(1)).toEqual([
      '1:reatom',
      '1:zustand',
      '2:reatom',
      '2:zustand',
      '3:reatom',
      '3:zustand',
      '4:reatom',
      '4:zustand',
    ])
    expect(cellsOf(2)).toEqual(cellsOf(1).toReversed())
    expect(cellsOf(3)).toEqual(cellsOf(1))
    expect(queue).toHaveLength(24)
  })

  it('gives every run a distinct id the run page accepts', () => {
    const queue = runQueueOf(publishedScenarioSet, catalog, 10)
    const ids = queue.map(({ runId }) => runId)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(runIdPattern)
  })

  it('opens the run page with the scenario, scale, technology and run id of the ticket', () => {
    const [ticket] = runQueueOf(publishedScenarioSet.slice(-1), ['zustand'], 1)
    if (ticket === undefined) throw new Error('no ticket')
    const url = new URL(runUrlOf('http://127.0.0.1:4000', ticket, 'lab'))
    expect(url.pathname).toBe('/run/')
    const read = readRunPageParams(url.search)
    if (!('params' in read)) throw new Error(read.error.message)
    expect(read.params).toMatchObject({
      technology: 'zustand',
      mode: 'lab',
      runId: ticket.runId,
      scenario: { userCount: 400, scale: 1, durationMs: 30_000, endScoreRate: 500, cpuSlowdown: 4 },
    })
    expect(runTimeoutMsOf(ticket)).toBeGreaterThan(4 * 30_000)
  })
})

describe('preflight count gate', () => {
  it('opens the gate cell in count mode, drained unless the library counts at realtime only', () => {
    for (const isRealtimeOnly of [false, true]) {
      const url = new URL(gateUrlOf('http://127.0.0.1:4000', 'nanostores', isRealtimeOnly))
      const read = readRunPageParams(url.search)
      if (!('params' in read)) throw new Error(read.error.message)
      expect(read.params).toMatchObject({
        technology: 'nanostores',
        mode: 'count',
        pacing: isRealtimeOnly ? 'realtime' : 'drain',
        hasDeadline: false,
        scenario: { userCount: 400, scale: 1, durationMs: 30_000 },
      })
    }
  })
})

describe('tree state', () => {
  const commit = '0123456789abcdef0123456789abcdef01234567'

  it('records the commit of a clean tree', () => {
    expect(decideSource({ commit, isDirty: false }, false)).toEqual({
      source: { commit, isDraft: false },
    })
  })

  it('refuses a dirty or commit-less tree without --allow-dirty', () => {
    expect(decideSource({ commit, isDirty: true }, false)).toHaveProperty('refusal')
    expect(decideSource({ commit: null, isDirty: false }, false)).toHaveProperty('refusal')
  })

  it('marks every --allow-dirty pass as a draft', () => {
    expect(decideSource({ commit: null, isDirty: true }, true)).toEqual({
      source: { commit: null, isDraft: true },
    })
    expect(decideSource({ commit, isDirty: false }, true)).toEqual({
      source: { commit, isDraft: true },
    })
  })
})

describe('tree state outside a checkout', () => {
  it('reads a folder without git as commit-less and dirty, so only --allow-dirty measures it', () => {
    const folder = mkdtempSync(join(tmpdir(), 'bench-no-git-'))
    try {
      const tree = readTreeState(folder)
      expect(tree).toEqual({ commit: null, isDirty: true })
      expect(decideSource(tree, false)).toHaveProperty('refusal')
      expect(decideSource(tree, true)).toEqual({ source: { commit: null, isDraft: true } })
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  })

  it('sees a commit or a change of dirtiness as another tree', () => {
    const commit = 'a'.repeat(40)
    expect(isSameTree({ commit, isDirty: false }, { commit, isDirty: false })).toBe(true)
    expect(isSameTree({ commit, isDirty: false }, { commit, isDirty: true })).toBe(false)
    expect(isSameTree({ commit, isDirty: false }, { commit: 'b'.repeat(40), isDirty: false })).toBe(
      false,
    )
  })
})

describe('what a run played', () => {
  const [ticket] = runQueueOf(
    publishedScenarioSet.filter(({ key }) => key === 'users-400-cpu-4'),
    ['zustand'],
    1,
  )
  if (ticket === undefined) throw new Error('no ticket')

  it('accepts the scenario and scale of its ticket', () => {
    expect(playedScenarioProblemOf(ticket, { ...ticket.scenario, scale: ticket.scale })).toBeNull()
  })

  it('rejects another user count, CPU slowdown or scale, and a done without ready', () => {
    expect(playedScenarioProblemOf(ticket, { ...ticket.scenario, userCount: 100, scale: 1 })).toBe(
      'the run page played users-100-cpu-4 at scale 1, not users-400-cpu-4 at scale 1',
    )
    expect(playedScenarioProblemOf(ticket, { ...ticket.scenario, cpuSlowdown: 1, scale: 1 })).toBe(
      'the run page played users-400-cpu-1 at scale 1, not users-400-cpu-4 at scale 1',
    )
    expect(playedScenarioProblemOf(ticket, { ...ticket.scenario, scale: 2 })).toContain(
      'at scale 2, not users-400-cpu-4 at scale 1',
    )
    expect(playedScenarioProblemOf(ticket, null)).toBe(
      'the run page sent done before ready, so its scenario is unknown',
    )
  })

  it('fails a run with commits outside any delivered event', () => {
    expect(harnessFailureOf({ unattributedCommits: 0 })).toBeNull()
    expect(harnessFailureOf({ unattributedCommits: 3 })).toBe(
      '3 commits outside any delivered event (unattributed): the run is not counted',
    )
  })
})

describe('CPU slowdown sentinel', () => {
  it('runs the same loop with the same checksum', () => {
    const first = sentinelLoop(10_000)
    expect(first.elapsedMs).toBeGreaterThanOrEqual(0)
    expect(sentinelLoop(10_000).checksum).toBe(first.checksum)
    expect(sentinelLoop(10_001).checksum).not.toBe(first.checksum)
  })

  it('doubles the iterations until a loop takes the target time', async () => {
    const asked: number[] = []
    const iterations = await calibrateIterations(async (count) => {
      asked.push(count)
      return count / 2 ** 20
    }, 4)
    expect(iterations).toBe(2 ** 22)
    expect(asked).toEqual([2 ** 20, 2 ** 21, 2 ** 22])
  })

  it('accepts the median ratio within ±25% of the requested slowdown', () => {
    expect(judgeSentinel(4, [40, 42, 41], [160, 170, 900])).toEqual({
      ratio: 4.15,
      isAccepted: true,
    })
    expect(judgeSentinel(4, [40, 42, 41], [44, 41, 43])).toEqual({ ratio: 1.05, isAccepted: false })
    expect(judgeSentinel(4, [], [44])).toEqual({ ratio: null, isAccepted: false })
  })
})

describe('environment', () => {
  it('probes the page timer, frames, isolation and memory flags', async () => {
    let frameAt = 0
    vi.stubGlobal('requestAnimationFrame', (callback: (at: number) => void) => {
      frameAt += 1000 / 60
      queueMicrotask(() => callback(frameAt))
      return 1
    })
    vi.stubGlobal('devicePixelRatio', 2)
    vi.stubGlobal('innerWidth', 1040)
    vi.stubGlobal('innerHeight', 760)
    vi.stubGlobal('crossOriginIsolated', true)
    vi.stubGlobal('gc', () => {})
    const probed = await probePage({ ...probeSizes, timeBudgetMs: 5, distinctTimes: 20 })
    expect(probed).toMatchObject({
      devicePixelRatio: 2,
      viewport: { width: 1040, height: 760 },
      crossOriginIsolated: true,
      isGcExposed: true,
    })
    expect(probed.frameTimes).toHaveLength(probeSizes.frames)
    expect(probed.timeReadings.length).toBeGreaterThan(1)
  })

  it('assembles an allowlisted environment the validator accepts in a pass', () => {
    const environment = measuredEnvironmentOf({
      browserName: 'Chrome',
      browserVersion: '143.0.7499.40',
      flags: [...benchChromeFlags, headlessFlag],
      machine: { os: 'macOS 15.1', cpuModel: 'Apple M2', memoryGb: 16 },
      probe,
      cpuRatios: {},
    })
    expect(environment).toMatchObject({
      browser: 'Chrome 143.0.7499.40',
      timerResolutionMs: 0.005,
      rafHz: 60,
    })
    const header = measuredHeaderOf({
      options: { label: null, frame: 'top', viewport: defaultViewport },
      source: { commit: null, isDraft: true },
      environment,
      libraries: librariesOf(
        ['reference', 'zustand'],
        (id) => (id === 'zustand' ? ['zustand'] : []),
        {
          zustand: '5.1.0',
        },
      ),
      workloadFingerprint: `sha256:${'a'.repeat(64)}`,
      react: '19.3.1',
      startedAt: new Date('2026-12-07T20:15:30.000Z'),
    })
    expect(header).toMatchObject({
      id: 'draft-2026-12-07-201530',
      label: 'Chrome 143 on Apple M2',
      harness: 'bench',
      libraries: { reference: {}, zustand: { zustand: '5.1.0' } },
    })
    expect(header.note).toContain('Draft')
    expect(
      validatePass({ ...header, scenarios: [] }, { allowDraft: true, isPublished: false }).id,
    ).toBe(header.id)
  })

  it('names passes by date and short commit, and labels them by browser and CPU', () => {
    const startedAt = new Date('2026-12-07T08:00:00.000Z')
    const commit = 'abcdef0123456789abcdef0123456789abcdef01'
    expect(passIdOf({ commit, isDraft: false }, startedAt)).toBe('2026-12-07-abcdef0')
    expect(
      passLabelOf('Mine', {
        ...measuredEnvironmentOf({
          browserName: 'Chrome',
          browserVersion: '1.2',
          flags: [],
          machine: { os: 'Linux', cpuModel: null, memoryGb: null },
          probe,
          cpuRatios: {},
        }),
      }),
    ).toBe('Mine')
    expect(
      passLabelOf(
        null,
        measuredEnvironmentOf({
          browserName: 'Chrome',
          browserVersion: '143.0.1',
          flags: [],
          machine: { os: 'Ubuntu 24.04.1 LTS', cpuModel: null, memoryGb: null },
          probe,
          cpuRatios: {},
        }),
      ),
    ).toBe('Chrome 143 on Ubuntu 24.04.1 LTS')
    expect(cpuModelText('  Intel(R)   Core(TM) i7 ')).toBe('Intel(R) Core(TM) i7')
    expect(cpuModelText(undefined)).toBeNull()
  })
})
