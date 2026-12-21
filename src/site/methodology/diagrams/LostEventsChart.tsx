import { useId, useState } from 'react'
import { wholeSecondsOf } from '../../../core/scenario.ts'
import { fittedLinearRange } from '../../charts/axisRange.ts'
import { passNameOf } from '../../data/legacyPass.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import type { Palette } from '../../palette/palette.ts'
import { Readout } from '../../ui/Readout.tsx'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { LibraryPicker } from '../../ui/LibraryPicker.tsx'
import type { Backlog } from '../data/lostEvents.ts'
import { backlogOf } from '../data/lostEvents.ts'
import { secondsText } from '../facts/describe.ts'
import { countText, lostText, percentText } from '../../format/numberText.ts'
import { deadlineAfterScheduleMs } from '../facts/harnessFacts.ts'
import { percentOf } from './cssShare.ts'
import { clampIndex } from '../../ui/clampIndex.ts'
import { useIndexScrub } from './indexScrub.ts'

const percent = 100

function pathOf(values: readonly number[]) {
  return ['M0 0', ...values.map((value, index) => `L${index + 1} ${value}`)].join(' ')
}

function areaOf(upper: readonly number[], lower: readonly number[]) {
  const top = upper.map((value, index) => `L${index + 1} ${value}`)
  const bottom = lower.map((value, index) => `L${index + 1} ${value}`).reverse()
  return ['M0 0', ...top, ...bottom, 'Z'].join(' ')
}

type ChartProps = { backlog: Backlog; color: string; selected: number; scheduleSeconds: number }

function Plot({ backlog, color, selected, scheduleSeconds }: ChartProps) {
  const seconds = backlog.delivered.length
  const axis = fittedLinearRange([...backlog.scheduled, ...backlog.delivered])
  const marks = [
    {
      atSecond: scheduleSeconds,
      label: 'schedule ends',
      look: 'hidden sm:block',
      labelLook: 'top-0',
    },
    { atSecond: seconds, label: 'deadline', look: '', labelLook: 'top-0 sm:top-4' },
  ]
  return (
    <>
      {axis.ticks.map((tick) => (
        <span
          key={tick}
          aria-hidden="true"
          className="absolute inset-x-0 border-t border-dashed border-line"
          style={{ bottom: percentOf(tick / axis.max) }}
        >
          <span className="absolute right-full mr-1.5 -translate-y-1/2 text-[0.6875rem] leading-none text-ink-muted">
            {countText(tick)}
          </span>
        </span>
      ))}
      {marks.map((mark) => (
        <span
          key={mark.label}
          aria-hidden="true"
          className={`absolute inset-y-0 border-l border-dashed border-line-strong ${mark.look}`}
          style={{ left: percentOf(mark.atSecond / seconds) }}
        >
          <span
            className={`absolute right-1 text-[0.6875rem] leading-4 whitespace-nowrap text-ink-muted ${mark.labelLook}`}
          >
            {mark.label}
          </span>
        </span>
      ))}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${seconds} ${axis.max}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full -scale-y-100 overflow-visible"
      >
        <path
          d={areaOf(backlog.scheduled, backlog.delivered)}
          fill="var(--color-hatch)"
          opacity="0.55"
        />
        <path
          d={pathOf(backlog.scheduled)}
          fill="none"
          stroke="var(--color-ink-muted)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={pathOf(backlog.delivered)}
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={selected + 1}
          x2={selected + 1}
          y1={0}
          y2={axis.max}
          stroke="var(--color-ink)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </>
  )
}

const timeTickStep = 5

const phoneTickStep = 10

function TimeAxis({ seconds }: { seconds: number }) {
  const ticks = Array.from(
    { length: Math.floor(seconds / timeTickStep) + 1 },
    (_, index) => index * timeTickStep,
  )
  const last = ticks.length - 1
  const lastPhoneTick = ticks.findLast((tick) => tick % phoneTickStep === 0)
  return (
    <div aria-hidden="true" className="relative h-4 text-[0.6875rem] leading-4 text-ink-muted">
      {ticks.map((tick, index) => {
        const isOnPhones = tick % phoneTickStep === 0
        const place = index === 0 ? '' : index === last ? '-translate-x-full' : '-translate-x-1/2'
        return (
          <span
            key={tick}
            className={`absolute whitespace-nowrap ${place} ${isOnPhones ? '' : 'hidden sm:inline'}`}
            style={{ left: percentOf(tick / seconds) }}
          >
            {tick}
            {index === last ? ' s' : null}
            {index !== last && tick === lastPhoneTick ? (
              <span className="sm:hidden"> s</span>
            ) : null}
          </span>
        )
      })}
    </div>
  )
}

function Legend({ color }: { color: string }) {
  return (
    <ul
      aria-label="Legend"
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs leading-5 text-ink-muted"
    >
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="h-0.5 w-4 bg-ink-muted" />
        Scheduled so far
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="h-0.5 w-4" style={{ backgroundColor: color }} />
        Delivered so far
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="h-2.5 w-4 bg-hatch" />
        Waiting in the queue
      </li>
    </ul>
  )
}

type LostEventsChartProps = {
  data: ScenarioData
  palette: Palette
  technologies: readonly string[]
}

export function LostEventsChart({ data, palette, technologies }: LostEventsChartProps) {
  const [technology, setTechnology] = useState(technologies[0] ?? '')
  const scale = data.scales[0] ?? 1
  const backlog = backlogOf(data, technology, scale)
  const seconds = backlog?.delivered.length ?? 0
  const [picked, setPicked] = useState(Number.POSITIVE_INFINITY)
  const selected = clampIndex(picked, seconds)
  const scrub = useIndexScrub(seconds, selected, setPicked)
  const readoutId = useId()
  const scheduleSeconds = wholeSecondsOf(data.scenario.durationMs)
  const color = palette.of(technology).color
  const scheduledNow = backlog?.scheduled[selected] ?? 0
  const deliveredNow = backlog?.delivered[selected] ?? 0
  const valueText = `Second ${selected + 1}: ${countText(scheduledNow)} scheduled, ${countText(deliveredNow)} delivered`
  return (
    <figure className="space-y-3">
      <LibraryPicker
        label="Library"
        technologies={technologies}
        value={technology}
        onChange={setTechnology}
      />
      {backlog === null ? (
        <p className="text-sm text-ink-muted">This library has no per-second record here.</p>
      ) : (
        <>
          <Legend color={color} />
          <div className="pl-12">
            <div className="relative h-44 sm:h-52">
              <Plot
                backlog={backlog}
                color={color}
                selected={selected}
                scheduleSeconds={scheduleSeconds}
              />
              <div
                role="slider"
                tabIndex={0}
                aria-label="Second of the run"
                aria-valuemin={1}
                aria-valuemax={seconds}
                aria-valuenow={selected + 1}
                aria-valuetext={valueText}
                aria-describedby={readoutId}
                className="absolute inset-0 cursor-pointer touch-pan-y select-none"
                {...scrub}
              />
            </div>
            <TimeAxis seconds={seconds} />
          </div>
          <Readout id={readoutId} lines={2} label="Selected second">
            <p className="flex flex-wrap gap-x-3">
              <span>
                <span className="font-bold">Second {selected + 1}</span>
                {selected >= scheduleSeconds ? (
                  <span className="text-ink-muted"> (catching up)</span>
                ) : null}
              </span>
              <span>
                <span className="text-ink-muted">scheduled</span> {countText(scheduledNow)}
              </span>
              <span>
                <span className="text-ink-muted">delivered</span> {countText(deliveredNow)}
              </span>
              <span>
                <span className="text-ink-muted">waiting</span>{' '}
                <span className="font-bold">
                  {countText(Math.max(scheduledNow - deliveredNow, 0))}
                </span>
              </span>
            </p>
            <p className="text-ink-muted">
              At the deadline <LibraryName technology={technology} /> had delivered{' '}
              {percentText(backlog.deliveredShare * percent)} in this run; median of the counted
              runs:{' '}
              {backlog.medianLostPercent === null
                ? '–'
                : `${lostText(backlog.medianLostPercent)} lost`}
              .
            </p>
          </Readout>
        </>
      )}
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        Scale {scale} at CPU ×{data.scenario.cpuSlowdown}, {passNameOf(data.pass)}’s details run:
        scheduled from the schedule, delivered from the run’s per-second samples. What still waits{' '}
        {secondsText(deadlineAfterScheduleMs)} after the schedule is lost.
      </figcaption>
    </figure>
  )
}
