import { Marker } from '../../palette/Marker.tsx'
import type { Palette } from '../../palette/palette.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import { CheckIcon } from '../../ui/sectionIcons.tsx'
import type { DetailsColumn } from './internalsData.ts'

function placesText(count: number) {
  return count === 1 ? '1 place' : `${count} places`
}

type UiCheckProps = {
  columns: readonly DetailsColumn[]
  palette: Palette
}

export function UiCheck({ columns, palette }: UiCheckProps) {
  const mismatched = columns.filter(({ summary }) => summary.mismatchCount > 0)
  if (mismatched.length === 0) {
    return (
      <p className="flex items-start gap-2 text-sm">
        <CheckIcon className="mt-1 size-3 shrink-0 text-ok" />
        The views on screen matched the state for every library shown.
      </p>
    )
  }
  return (
    <ul className="space-y-2">
      {mismatched.map(({ technology, summary }) => {
        const style = palette.of(technology)
        const listed = summary.mismatches.length
        return (
          <li key={technology} data-tech={technology}>
            <Disclosure
              look="boxed"
              summary={
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Marker slot={style} />
                  <span className="truncate">{style.label}</span>
                  <span className="font-normal whitespace-nowrap text-bad">
                    differed in {placesText(summary.mismatchCount)}
                  </span>
                </span>
              }
            >
              <ul className="list-disc space-y-1 pl-5 font-mono text-xs break-words">
                {summary.mismatches.map((mismatch, index) => (
                  <li key={`${index}-${mismatch}`}>{mismatch}</li>
                ))}
              </ul>
              {listed < summary.mismatchCount ? (
                <p className="mt-2 text-xs text-ink-muted">
                  The run kept the first {listed} of {summary.mismatchCount}.
                </p>
              ) : null}
            </Disclosure>
          </li>
        )
      })}
    </ul>
  )
}
