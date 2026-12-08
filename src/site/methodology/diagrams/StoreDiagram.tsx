import type { ReactNode } from 'react'
import { getAppSize } from '../../../core/appLoad.ts'
import { topCount } from '../../../core/derive.ts'
import { defaultScenario } from '../../../core/scenario.ts'
import { boardComponentKinds, derivedNames } from '../../../core/types.ts'
import { countText } from '../../format/numberText.ts'

function DownArrow() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="mx-auto my-1 size-4 text-ink-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 2.5v10M4 9l4 4 4-4" />
    </svg>
  )
}

type BoxProps = {
  title: string
  isStore?: boolean
  children: ReactNode
}

function Box({ title, isStore = false, children }: BoxProps) {
  return (
    <div
      className={`rounded-lg border bg-surface px-3 py-2 ${isStore ? 'border-accent' : 'border-line-strong'}`}
    >
      <p className={`text-sm font-semibold ${isStore ? 'text-accent' : ''}`}>{title}</p>
      <div className="mt-0.5 text-xs leading-5 text-ink-muted sm:text-[0.8125rem]">{children}</div>
    </div>
  )
}

const app = getAppSize(1)

export function StoreDiagram() {
  const { startScoreRate, endScoreRate, userCount } = defaultScenario
  return (
    <figure className="space-y-3">
      <div className="rounded-xl border border-dashed border-line-strong bg-surface-raised p-3 sm:p-4">
        <p className="mb-2 text-xs font-medium text-ink-muted">One page, one React root</p>
        <div className="mx-auto max-w-xl">
          <Box title="Scripted events">
            Score updates speeding up from {startScoreRate} to {endScoreRate} a second, steady board
            events and the app’s own traffic, one event per task
          </Box>
          <DownArrow />
          <Box title="One shared store" isStore>
            Every component below subscribes to it; {derivedNames.length} derived values are
            computed from it
          </Box>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <div>
              <DownArrow />
              <Box title="The board">
                {countText(userCount)} users, a card for each visible one, a top {topCount}{' '}
                leaderboard, a badge and a clock: {boardComponentKinds.length} kinds of tracked
                components
              </Box>
            </div>
            <div>
              <DownArrow />
              <Box title="The rest of the app">
                {countText(app.features)} features, {countText(app.components)} hidden components
                with {countText(app.subscriptions)} subscriptions, {countText(app.sideEffects)} side
                effects
              </Box>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        The app is shown at scale 1; higher scales multiply it. The board stays the same.
      </figcaption>
    </figure>
  )
}
