import type { CSSProperties } from 'react'
import { defaultScenario, millisecondsPerSecond } from '../../../core/scenario.ts'
import { Meter } from '../../ui/Meter.tsx'
import { meterStyle, sharePercentText } from '../../ui/meterStyle.ts'

const { durationMs } = defaultScenario

const secondRem = 0.1875

const cellGapRem = 0.0625

function remOf(milliseconds: number) {
  return (milliseconds / millisecondsPerSecond) * secondRem
}

function stripStyle(cellMs: number): CSSProperties {
  const variables: Record<string, string> = {
    '--meter-pitch': `${remOf(cellMs)}rem`,
    '--meter-cell': `${remOf(cellMs) - cellGapRem}rem`,
    width: `${remOf(durationMs) - cellGapRem}rem`,
  }
  return variables
}

function windowStyle(startMs: number, endMs: number): CSSProperties {
  const variables: Record<string, string> = {
    left: sharePercentText(startMs / durationMs),
    width: sharePercentText((endMs - startMs) / durationMs),
  }
  return {
    ...meterStyle({ share: 1, fill: 'var(--color-ink-muted)', track: 'transparent' }),
    ...variables,
  }
}

type RunWindowProps = { startMs?: number; endMs?: number; cellMs?: number }

export function RunWindow({
  startMs = 0,
  endMs = durationMs,
  cellMs = millisecondsPerSecond,
}: RunWindowProps) {
  return (
    <span aria-hidden="true" className="inline-block shrink-0" style={stripStyle(cellMs)}>
      <Meter
        share={0}
        track="var(--color-line-strong)"
        className="h-2 w-full forced-color-adjust-none"
      >
        <span className="absolute inset-y-0 meter-blocks" style={windowStyle(startMs, endMs)} />
      </Meter>
    </span>
  )
}
