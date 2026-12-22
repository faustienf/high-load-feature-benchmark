import type { ReactNode } from 'react'
import type { Loadable } from '../../data/loadableCache.ts'
import { passNameOf } from '../../data/legacyPass.ts'
import { showEveryTechnology } from '../../state/pageState.ts'
import { Button } from '../../ui/Button.tsx'
import { useIsNearViewport } from '../../ui/useIsNearViewport.ts'
import type { CpuPick, ShownPass, ShownScenarios } from './passData.ts'
import { retryMainScenarios, useMainScenarios, useShownPass } from './passData.ts'

function shownPassName(pass: Loadable<ShownPass>) {
  return pass.status === 'ready' ? passNameOf(pass.value.pass.header) : 'the pass'
}

type PassFigureProps = {
  pickCpus: CpuPick
  placeholderClass: string
  children: (shown: ShownScenarios) => ReactNode
}

type PlaceholderProps = { sizeClass: string; isStatus?: boolean; children: ReactNode }

function Placeholder({ sizeClass, isStatus = true, children }: PlaceholderProps) {
  return (
    <div
      role={isStatus ? 'status' : undefined}
      className={`grid place-items-center gap-3 rounded-xs border border-dashed border-line-strong text-sm text-ink-muted ${sizeClass}`}
    >
      {children}
    </div>
  )
}

function LoadedFigure({ pickCpus, placeholderClass, children }: PassFigureProps) {
  const pass = useShownPass()
  const shown = useMainScenarios(pickCpus)
  const passName = shownPassName(pass)
  if (shown.status === 'loading') {
    return <Placeholder sizeClass={placeholderClass}>Loading {passName}…</Placeholder>
  }
  if (shown.status === 'error') {
    return (
      <Placeholder sizeClass={placeholderClass}>
        <span className="grid justify-items-center gap-3">
          <span>
            Could not load {passName}: {shown.message}
          </span>
          <Button size="compact" onClick={() => retryMainScenarios(pass, pickCpus)}>
            Try again
          </Button>
        </span>
      </Placeholder>
    )
  }
  if (shown.value.technologies.length === 0) {
    return (
      <Placeholder sizeClass={placeholderClass}>
        <span className="grid justify-items-center gap-3 px-4 text-center">
          <span>
            No libraries shown: the library filter on the results page hides every library.
          </span>
          <Button size="compact" onClick={() => showEveryTechnology(shown.value.passTechnologies)}>
            Show all
          </Button>
        </span>
      </Placeholder>
    )
  }
  return children(shown.value)
}

export function PassFigure(props: PassFigureProps) {
  const { slot, isNear } = useIsNearViewport<HTMLDivElement>()
  return (
    <div ref={slot}>
      {isNear ? (
        <LoadedFigure {...props} />
      ) : (
        <Placeholder sizeClass={props.placeholderClass} isStatus={false}>
          Real numbers from the published pass
        </Placeholder>
      )}
    </div>
  )
}
