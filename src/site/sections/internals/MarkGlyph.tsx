import { CheckIcon } from '../../ui/sectionIcons.tsx'
import type { TotalsMark } from './marks.ts'
import { markLabels, marksWithOwnText } from './marks.ts'

const glyphClass = 'inline-block size-2.5 shrink-0 align-[0.05em]'

function OverGlyph() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true" className={`${glyphClass} text-bad`}>
      <path d="M5 1.25 9.25 8.75H.75Z" fill="currentColor" />
    </svg>
  )
}

function UnderGlyph() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true" className={`${glyphClass} text-warn`}>
      <path d="M5 8.75 9.25 1.25H.75Z" fill="currentColor" />
    </svg>
  )
}

function ExcludedGlyph() {
  return (
    <svg
      viewBox="0 0 10 10"
      aria-hidden="true"
      className={`${glyphClass} text-bad`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    >
      <circle cx="5" cy="5" r="3.75" />
      <path d="M2.4 7.6 7.6 2.4" />
    </svg>
  )
}

function DiffsGlyph() {
  return (
    <svg
      viewBox="0 0 10 10"
      aria-hidden="true"
      className={`${glyphClass} text-bad`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      <path d="M2 2.25 8 7.75M8 2.25 2 7.75" />
    </svg>
  )
}

type MarkGlyphProps = {
  mark: TotalsMark
  isSpoken?: boolean
}

export function MarkGlyph({ mark, isSpoken = true }: MarkGlyphProps) {
  const isLabelSpoken = isSpoken && !marksWithOwnText.has(mark)
  return (
    <>
      {mark === 'over' ? <OverGlyph /> : null}
      {mark === 'under' ? <UnderGlyph /> : null}
      {mark === 'excluded' ? <ExcludedGlyph /> : null}
      {mark === 'diffs' ? <DiffsGlyph /> : null}
      {mark === 'matches' ? <CheckIcon className={`${glyphClass} text-ok`} /> : null}
      {isLabelSpoken ? <span className="sr-only">{markLabels[mark]}, </span> : null}
    </>
  )
}

export function MarkedValue({ mark, text }: { mark: TotalsMark | null; text: string }) {
  return (
    <span className="inline-flex items-center justify-end gap-1">
      {mark === null ? null : <MarkGlyph mark={mark} />}
      <span className={mark === 'diffs' ? 'text-bad' : undefined}>{text}</span>
    </span>
  )
}

export function MarksKey({ marks }: { marks: readonly TotalsMark[] }) {
  if (marks.length === 0) return null
  return (
    <ul aria-label="Marks" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
      {marks.map((mark) => (
        <li key={mark} className="inline-flex items-center gap-1.5">
          <MarkGlyph mark={mark} isSpoken={false} />
          {markLabels[mark]}
        </li>
      ))}
    </ul>
  )
}
