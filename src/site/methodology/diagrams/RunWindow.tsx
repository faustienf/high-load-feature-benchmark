import type { CSSProperties } from 'react'
import { defaultScenario, millisecondsPerSecond } from '../../../core/scenario.ts'
import { drawnLook } from '../../ui/dotLooks.ts'
import { sharePercentText } from '../../ui/shares.ts'

const { durationMs } = defaultScenario

const secondRem = 0.1875

const windowColor = 'var(--color-ink-muted)'

const everyOtherBlockColor = 'var(--color-ink)'

function widthOf(milliseconds: number) {
  return `${(milliseconds / millisecondsPerSecond) * secondRem}rem`
}

function windowFill(blockMs: number | undefined) {
  if (blockMs === undefined) {
    return windowColor
  }
  const blockEnd = widthOf(blockMs)
  return `repeating-linear-gradient(to right, ${windowColor} 0 ${blockEnd}, ${everyOtherBlockColor} ${blockEnd} ${widthOf(2 * blockMs)})`
}

function windowStyle(startMs: number, endMs: number, blockMs: number | undefined): CSSProperties {
  return {
    left: sharePercentText(startMs / durationMs),
    width: sharePercentText((endMs - startMs) / durationMs),
    background: windowFill(blockMs),
  }
}

type RunWindowProps = { startMs?: number; endMs?: number; blockMs?: number }

export function RunWindow({ startMs = 0, endMs = durationMs, blockMs }: RunWindowProps) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-block h-[calc(3*var(--dot-pitch))] shrink-0 bg-line-strong dot-grid [--dot-pitch:0.1875rem] [--dot-size:0.125rem] ${drawnLook}`}
      style={{ width: widthOf(durationMs) }}
    >
      <span className="absolute inset-y-0" style={windowStyle(startMs, endMs, blockMs)} />
    </span>
  )
}
