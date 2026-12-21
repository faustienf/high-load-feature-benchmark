import type { ReactNode } from 'react'
import { getAppSize } from '../../../core/appLoad.ts'
import { topCount } from '../../../core/derive.ts'
import { defaultScenario } from '../../../core/scenario.ts'
import { boardComponentKinds, derivedNames } from '../../../core/types.ts'
import { countText } from '../../format/numberText.ts'
import { Panel } from '../../ui/Panel.tsx'
import type { PanelTint } from '../../ui/panelTint.ts'
import { methodologySections } from '../methodologySections.ts'
import { sectionLookOf } from '../sectionLook.ts'

function DownArrow() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="mx-auto my-0.5 size-4 text-ink-muted"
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
  tint?: PanelTint
  children: ReactNode
}

function Box({ title, tint, children }: BoxProps) {
  return (
    <Panel
      title={title}
      titleAs="text"
      size="box"
      tint={tint}
      bodyClassName="px-2.5 pt-1 pb-2 text-xs leading-5 text-ink-muted sm:px-3 sm:text-[0.8125rem]"
    >
      {children}
    </Panel>
  )
}

const app = getAppSize(1)

const storeTint = sectionLookOf(methodologySections.purpose).tint

export function StoreDiagram() {
  const { startScoreRate, endScoreRate, userCount } = defaultScenario
  return (
    <figure className="space-y-3">
      <Panel
        title="One page, one React root"
        titleAs="text"
        size="caption"
        bodyClassName="px-2 pt-2 pb-3 sm:px-4 sm:pb-4"
      >
        <div className="mx-auto max-w-xl">
          <Box title="Scripted events">
            Board events, the score events among them speeding up from {startScoreRate} to{' '}
            {endScoreRate} a second, and feature events from the rest of the app, one event per task
          </Box>
          <DownArrow />
          <Box title="One shared store" tint={storeTint}>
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
      </Panel>
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        The app is shown at scale 1; higher scales multiply it. The board stays the same.
      </figcaption>
    </figure>
  )
}
