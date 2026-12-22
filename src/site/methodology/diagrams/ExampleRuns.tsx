import { ReadAs } from '../../ui/FormulaText.tsx'
import type { ExampleRuns } from '../data/exampleRuns.ts'
import { detailsRunOf, medianOf, middleRunsOf } from '../data/exampleRuns.ts'
import { Op } from '../prose.tsx'
import { runBoxColors } from './diagramLooks.ts'

type RunBoxesProps = { runs: ExampleRuns; picked: readonly number[] }

function RunBoxes({ runs, picked }: RunBoxesProps) {
  return (
    <span className="inline-flex items-center gap-0.5 align-middle">
      {runs.map((run) => (
        <span
          key={run}
          className={`grid h-5 place-items-center border px-1 text-[0.6875rem] leading-none font-bold ${runBoxColors(picked.includes(run))}`}
        >
          {run}
        </span>
      ))}
    </span>
  )
}

export function MedianExample({ runs }: { runs: ExampleRuns }) {
  const median = `${medianOf(runs)} ms`
  return (
    <ReadAs text={`${median} of ${runs.join(', ')}`}>
      <span className="whitespace-nowrap">
        <RunBoxes runs={runs} picked={middleRunsOf(runs)} /> <Op>→</Op> {median}
      </span>
    </ReadAs>
  )
}

export function DetailsRunExample({ runs }: { runs: ExampleRuns }) {
  const details = detailsRunOf(runs)
  return (
    <ReadAs text={`${details} of ${runs.join(', ')}`}>
      <RunBoxes runs={runs} picked={[details]} />
    </ReadAs>
  )
}
