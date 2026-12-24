import { describe, expect, it } from 'vitest'
import type { ResultsByScale } from '../../../results/passTypes.ts'
import { buildScoreboard } from '../../../analysis/scoreboard.ts'
import type { Scoreboard } from '../../../analysis/scoreboard.ts'
import { originalRules, ratioScale, scoringRules } from '../../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { fourFactorPreview } from '../../../analysis/testing/calibrationPreviews.ts'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { technologyStyle } from '../../palette/palette.ts'
import type { ReadoutContext } from './blockReadout.ts'
import { readBlock, readoutLineCount, severityStep } from './blockReadout.ts'

const lastBlock = 9

const defaultFactors = scoringRules.defaultFactors

const [originalLoad, originalLatency, originalEventTime] = [
  originalRules.factorRules.load.scale,
  originalRules.factorRules.uiLatency.scale,
  originalRules.factorRules.eventTime.scale,
]

function boardOf(
  factors: readonly CurrentFactor[],
  edit?: (results: ResultsByScale) => ResultsByScale,
  cpuSlowdown = 1,
) {
  const { scenario, resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown })
  const results = edit === undefined ? resultsByScale : edit(resultsByScale)
  return buildScoreboard(results, scenario, factors, technologies, scoringRules)
}

function contextOf(
  factors: readonly CurrentFactor[],
  hidden: readonly string[] = [],
  cpuSlowdown = 1,
): ReadoutContext {
  return {
    enabledFactors: factors,
    cpuSlowdown,
    labelOf: (technology) => technologyStyle(technology).label,
    isShown: (technology) => !hidden.includes(technology),
  }
}

function read(board: Scoreboard, technology: string, scale: number, context: ReadoutContext) {
  const row = board.rows.find((each) => each.technology === technology)
  const cell = row?.cells[board.scales.indexOf(scale)] ?? null
  return readBlock({ technology, scale, cell, blockIndex: lastBlock }, context)
}

describe('the readout of a block', () => {
  it('lists every factor that is on in the shown order and names the deciding one', () => {
    const readout = read(boardOf(defaultFactors), 'reatom', 4, contextOf(defaultFactors))
    expect(readout.title).toBe('Reatom · scale 4 · 27–30 s')
    expect(readout.lines.map((line) => [line.label, line.value, line.isDeciding])).toEqual([
      ['Mount time', '120 ms · ×1.44', false],
      ['Filter & sort', '1.55 ms · ×1.46', true],
      ['Event time', '0.68 ms · ×1.26', false],
      ['UI latency', '10 ms', false],
      ['Main-thread load', '22%', false],
      ['Lost events', '0%', false],
    ])
    expect(readout.working.map((working) => working.factor)).toEqual([
      'mountTime',
      'filterSort',
      'eventTime',
      'uiLatency',
      'load',
      'lostEvents',
    ])
    expect(readout.verdict).toBe('Block 0.7, set by filter & sort')
    expect(readout.notes).toEqual([])
  })

  it('shows both judgments of load and latency and marks the one that counts', () => {
    const readout = read(boardOf(defaultFactors), 'reatom', 4, contextOf(defaultFactors))
    const partsOf = (factor: CurrentFactor) =>
      readout.lines
        .find((line) => line.factor === factor)
        ?.parts.map((part) => [part.label, part.severity?.toFixed(2), part.isCounted])
    expect(partsOf('load')).toEqual([
      ['limit', '0.16', false],
      ['×1.1 vs best', '0.00', true],
    ])
    expect(partsOf('uiLatency')).toEqual([
      ['limit', '0.00', true],
      ['×1.4 vs best', '0.61', false],
    ])
    expect(partsOf('eventTime')).toEqual([])
    const load = readout.working.find((working) => working.factor === 'load')
    expect(load?.steps).toEqual([
      '22.1%',
      'Limit: 0 + (22.1% − 20.0%) ÷ (33.0% − 20.0%) = 0.16',
      'Vs best: 22.1% ÷ 20.6% (Nano Stores) = ×1.07',
      '×1.07 is below ×1.2, so 0',
      'min(0.16, 0.00) = 0.00: vs best',
    ])
  })

  it('names the CPU slowdown of the latency limits', () => {
    const board = boardOf(defaultFactors, undefined, 4)
    const readout = read(board, 'reatom', 4, contextOf(defaultFactors, [], 4))
    const latency = readout.working.find((working) => working.factor === 'uiLatency')
    expect(latency?.steps[1]).toBe('Limit at CPU ×4: 17.6 s reaches 8.0 s, so 4')
    expect(readout.verdict).toBe('Block 3.4, set by lost events')
  })

  it('names the fastest library and marks it when the library filter hides it', () => {
    const board = boardOf(defaultFactors)
    const eventTimeOf = (hiddenTechnologies: readonly string[]) =>
      read(board, 'reatom', 4, contextOf(defaultFactors, hiddenTechnologies)).working.find(
        (working) => working.factor === 'eventTime',
      )
    const shown = eventTimeOf([])
    const hidden = eventTimeOf(['nanostores'])
    expect(shown?.steps[0]).toBe('0.68 ms ÷ 0.54 ms (Nano Stores) = ×1.26')
    expect(hidden?.steps[0]).toBe('0.68 ms ÷ 0.54 ms (Nano Stores, hidden) = ×1.26')
  })

  it('reads a delivered share below 100% as lost events', () => {
    const readout = read(boardOf(defaultFactors), 'redux', 4, contextOf(defaultFactors))
    expect(readout.lines.find((line) => line.factor === 'lostEvents')?.value).toBe('69%')
    expect(readout.notes).toEqual([])
  })

  it('notes the lost events while the Lost events factor is off', () => {
    const factors: readonly CurrentFactor[] = ['eventTime', 'load', 'uiLatency']
    const readout = read(boardOf(factors), 'redux', 4, contextOf(factors))
    expect(readout.notes).toEqual(['69% of events lost (median)'])
    expect(readout.ariaLabel).toContain('69% of events lost (median)')
  })

  it('explains a scale where every run timed out', () => {
    const board = boardOf(defaultFactors, (results) => ({
      ...results,
      4: { ...results[4], jotai: { runs: [], failedRuns: 3 } },
    }))
    const readout = read(board, 'jotai', 4, contextOf(defaultFactors))
    expect(readout.lines).toEqual([])
    expect(readout.verdict).toBe('All 3 runs timed out → severity 4')
  })

  it('marks every factor that prints the severity of the block and counts them', () => {
    const decidingOf = (technology: string, cpuSlowdown: number) => {
      const board = boardOf(defaultFactors, undefined, cpuSlowdown)
      const readout = read(board, technology, 4, contextOf(defaultFactors, [], cpuSlowdown))
      const deciding = readout.lines.filter((line) => line.isDeciding)
      return {
        verdict: readout.verdict,
        severities: deciding.map((line) => [line.factor, line.severity?.toFixed(2)]),
      }
    }
    expect(decidingOf('redux', 1)).toEqual({
      verdict: 'Block 4.0, set by 3 factors',
      severities: [
        ['filterSort', '4.00'],
        ['eventTime', '4.00'],
        ['uiLatency', '4.00'],
      ],
    })
    expect(decidingOf('tanstack-query', 4)).toEqual({
      verdict: 'Block 4.0, set by 2 factors',
      severities: [
        ['mountTime', '3.99'],
        ['lostEvents', '4.00'],
      ],
    })
  })

  it('calls the number of each judgment a severity for screen readers', () => {
    const readout = read(boardOf(defaultFactors), 'reatom', 4, contextOf(defaultFactors))
    expect(readout.ariaLabel).toContain(
      'UI latency 10 ms, severity 0.0 (limit severity 0.0, counted; ×1.4 vs best severity 0.6)',
    )
  })

  it('says every factor is fine when the block prints as 0', () => {
    const factors = fourFactorPreview
    const readout = read(boardOf(factors), 'nanostores', 4, contextOf(factors))
    expect(readout.verdict).toBe('Block 0.0, every factor is fine')
    expect(readout.lines.some((line) => line.isDeciding)).toBe(false)
  })

  it('asks for a factor when none is on', () => {
    expect(read(boardOf([]), 'reatom', 4, contextOf([])).verdict).toBe(
      'Turn on a factor to color blocks',
    )
  })

  it('reserves a line for the title, the verdict, every judgment row and the notes', () => {
    const board = boardOf(defaultFactors)
    const readouts = ['reatom', 'redux'].map((technology) =>
      read(board, technology, 4, contextOf(defaultFactors)),
    )
    expect(readoutLineCount(readouts)).toBe(10)
  })
})

describe('the severity step', () => {
  it('writes the interpolation between the two anchors around the value', () => {
    expect(severityStep(1, originalEventTime, '×')).toBe('×1 is below ×1.1, so 0')
    expect(severityStep(4, originalEventTime, '×')).toBe('×4 reaches ×3.5, so 4')
    expect(severityStep(10, originalLoad, '%')).toBe('10% is below 20%, so 0')
    expect(severityStep(40, originalLoad, '%')).toBe('1 + (40% − 33%) ÷ (50% − 33%) = 1.41')
    expect(severityStep(1.5, originalEventTime, '×')).toBe(
      '1 + ln(1.5 ÷ 1.35) ÷ ln(1.8 ÷ 1.35) = 1.37',
    )
    expect(severityStep(3, ratioScale, '×')).toBe('2 + ln(3 ÷ 2.5) ÷ ln(4 ÷ 2.5) = 2.39')
  })

  it('prints the value and its anchors with the same decimals', () => {
    expect(severityStep(45, originalLatency, 'ms')).toBe(
      '1 + ln(45 ms ÷ 33 ms) ÷ ln(100 ms ÷ 33 ms) = 1.28',
    )
    expect(severityStep(2600, originalLatency, 'ms')).toBe('2.6 s reaches 2 s, so 4')
  })
})

describe('the worked steps add up', () => {
  const division = /([\d.,]+)\s?(ms|s|%)? ÷ ([\d.,]+)\s?(ms|s|%)? .*= ×([\d.,]+)$/
  const interpolation =
    /^(\d) \+ (ln\()?\(?([\d.,]+)\D*? [÷−] ([\d.,]+)\D*?\)? ÷ (ln\()?\(?([\d.,]+)\D*? [÷−] ([\d.,]+)\D*?\) = ([\d.]+)$/
  const numberOf = (text: string | undefined) => Number((text ?? '').replaceAll(',', ''))
  const decimalsOf = (text: string | undefined) => (text ?? '').split('.')[1]?.length ?? 0

  function everyWorking(cpuSlowdown: number) {
    const board = boardOf(defaultFactors, undefined, cpuSlowdown)
    const context = contextOf(defaultFactors, [], cpuSlowdown)
    return board.rows.flatMap((row) =>
      board.scales.flatMap((scale, column) =>
        Array.from(
          { length: board.blockCount },
          (_, blockIndex) =>
            readBlock(
              { technology: row.technology, scale, cell: row.cells[column] ?? null, blockIndex },
              context,
            ).working,
        ).flat(),
      ),
    )
  }

  function everyStep(cpuSlowdown: number) {
    return everyWorking(cpuSlowdown).flatMap((working) => working.steps)
  }

  it.each([1, 4])(
    'prints the load or latency of a block the same way in every step at CPU ×%i',
    (cpu) => {
      const workings = everyWorking(cpu).filter(
        ({ factor }) => factor === 'load' || factor === 'uiLatency',
      )
      expect(workings.length).toBeGreaterThan(100)
      for (const { steps } of workings) {
        const [value = '', limit = '', versusBest = ''] = steps
        expect([steps, limit.includes(`: ${value} `) || limit.includes(`(${value} `)]).toEqual([
          steps,
          true,
        ])
        expect([steps, versusBest.startsWith(`Vs best: ${value}`)]).toEqual([steps, true])
      }
    },
  )

  it.each([1, 4])('reproduces every printed ratio from the printed inputs at CPU ×%i', (cpu) => {
    const divisions = everyStep(cpu).flatMap((step) => {
      const match = division.exec(step)
      return match === null ? [] : [match]
    })
    expect(divisions.length).toBeGreaterThan(100)
    for (const [step, value, , base, , ratio] of divisions) {
      const lastDigit = 10 ** -Math.max(2, decimalsOf(ratio))
      const gap = Math.abs(numberOf(value) / numberOf(base) - numberOf(ratio))
      expect([step, gap <= lastDigit]).toEqual([step, true])
    }
  })

  it.each([1, 4])('reproduces every printed severity from the printed terms at CPU ×%i', (cpu) => {
    const steps = everyStep(cpu).flatMap((step) => {
      const match = interpolation.exec(step.replace(/^.*?: (?=\d \+)/, ''))
      return match === null ? [] : [match]
    })
    expect(steps.length).toBeGreaterThan(100)
    for (const [step, floorSeverity, isLog, value, floor, , ceiling, , severity] of steps) {
      const [v, f, c] = [value, floor, ceiling].map(numberOf)
      const share =
        isLog === undefined
          ? ((v ?? 0) - (f ?? 0)) / ((c ?? 0) - (f ?? 0))
          : Math.log((v ?? 0) / (f ?? 1)) / Math.log((c ?? 0) / (f ?? 1))
      expect([step, (Number(floorSeverity) + share).toFixed(2)]).toEqual([step, severity])
    }
  })

  it('prints a ratio next to an anchor with the digits that tell them apart', () => {
    expect(severityStep(1.1996, ratioScale, '×')).toBe('×1.1996 is below ×1.2, so 0')
    expect(severityStep(1.2004, ratioScale, '×')).toBe(
      '0 + ln(1.2004 ÷ 1.2) ÷ ln(1.6 ÷ 1.2) = 0.00',
    )
    expect(severityStep(15.99, originalLatency, 'ms')).toBe('15.99 ms is below 16.00 ms, so 0')
  })
})
