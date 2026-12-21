import type { RunSummary } from '../../../results/passTypes.ts'
import { listText } from '../../format/listText.ts'
import { Marker } from '../../palette/Marker.tsx'
import type { Palette } from '../../palette/palette.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import { CheckLine } from './CheckLine.tsx'
import type { ScaleColumns } from '../blocks/scaleDetails.ts'
import { technologiesIn } from '../blocks/scaleDetails.ts'

function placesText(count: number) {
  return count === 1 ? '1 place' : `${count} places`
}

type ScaleMismatch = {
  scale: number
  summary: RunSummary
}

type LibraryMismatches = {
  technology: string
  mismatches: ScaleMismatch[]
}

function mismatchesOf(shown: readonly ScaleColumns[]): LibraryMismatches[] {
  const byTechnology = new Map<string, ScaleMismatch[]>()
  for (const { scale, columns } of shown) {
    for (const { technology, summary } of columns) {
      if (summary.mismatchCount === 0) continue
      const known = byTechnology.get(technology)
      if (known === undefined) byTechnology.set(technology, [{ scale, summary }])
      else known.push({ scale, summary })
    }
  }
  return [...byTechnology].map(([technology, mismatches]) => ({ technology, mismatches }))
}

function differedText(mismatches: readonly ScaleMismatch[], isMultiScale: boolean) {
  if (!isMultiScale) {
    return `differed in ${placesText(mismatches.reduce((sum, { summary }) => sum + summary.mismatchCount, 0))}`
  }
  const parts = mismatches.map(({ scale, summary }, index) =>
    index === 0
      ? `${placesText(summary.mismatchCount)} at scale ${scale}`
      : `${summary.mismatchCount} at scale ${scale}`,
  )
  return `differed in ${listText(parts)}`
}

function MismatchList({ summary }: { summary: RunSummary }) {
  const listed = summary.mismatches.length
  return (
    <>
      <ul className="list-disc space-y-1 pl-5 text-xs break-words">
        {summary.mismatches.map((mismatch, index) => (
          <li key={`${index}-${mismatch}`}>{mismatch}</li>
        ))}
      </ul>
      {listed < summary.mismatchCount ? (
        <p className="mt-2 text-xs text-ink-muted">
          The run kept the first {listed} of {summary.mismatchCount}.
        </p>
      ) : null}
    </>
  )
}

type ViewsCheckProps = {
  shown: readonly ScaleColumns[]
  palette: Palette
}

function librariesText(technologies: readonly string[], palette: Palette) {
  const [only] = technologies
  if (technologies.length === 1 && only !== undefined) return palette.of(only).label
  return technologies.length === 2 ? 'both libraries' : 'every library'
}

export function ViewsCheck({ shown, palette }: ViewsCheckProps) {
  const isMultiScale = shown.length > 1
  const mismatched = mismatchesOf(shown)
  if (mismatched.length === 0) {
    return (
      <CheckLine isOk label="Views">
        matched the state in {librariesText(technologiesIn(shown), palette)}
        {isMultiScale ? ' at every scale' : ''}.
      </CheckLine>
    )
  }
  return (
    <ul className="space-y-2">
      {mismatched.map(({ technology, mismatches }) => {
        const style = palette.of(technology)
        return (
          <li key={technology} data-tech={technology}>
            <Disclosure
              look="boxed"
              summary={
                <span className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5">
                  <Marker slot={style} />
                  <span className="truncate">{style.label}</span>
                  <span className="font-normal text-bad">
                    views {differedText(mismatches, isMultiScale)}
                  </span>
                </span>
              }
            >
              <div className="space-y-3">
                {mismatches.map(({ scale, summary }) => (
                  <div key={scale} className="space-y-1">
                    {isMultiScale ? <p className="text-xs font-bold">Scale {scale}</p> : null}
                    <MismatchList summary={summary} />
                  </div>
                ))}
              </div>
            </Disclosure>
          </li>
        )
      })}
    </ul>
  )
}
