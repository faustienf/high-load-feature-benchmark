import { SeverityChip } from '../../palette/SeverityChip.tsx'
import { Readout } from '../../ui/Readout.tsx'
import { severityText } from '../../format/severityText.ts'
import type { BlockReadout, FactorLine, JudgementPart } from './blockReadout.ts'
import { FactorTerm } from './FactorSymbol.tsx'

function PartText({ part }: { part: JudgementPart }) {
  const severity = part.severity === null ? '' : ` ${severityText(part.severity)}`
  return (
    <span className={part.isCounted ? 'font-bold text-ink' : undefined}>
      {part.label}
      {severity}
    </span>
  )
}

function isEveryPartJudged(parts: readonly JudgementPart[]) {
  return parts.length > 1 && parts.every((part) => part.severity !== null)
}

function partsSentence(parts: readonly JudgementPart[]) {
  const judged = parts
    .map((part) => {
      if (part.severity === null) return part.label
      return `${part.label} ${severityText(part.severity)}${part.isCounted ? ', counted' : ''}`
    })
    .join('; ')
  return isEveryPartJudged(parts) ? `${judged}; the milder counts` : judged
}

function JudgementParts({ parts }: { parts: readonly JudgementPart[] }) {
  const isMin = isEveryPartJudged(parts)
  const separator = isMin ? ', ' : ' · '
  return (
    <span className="col-start-2 col-end-4 truncate text-[0.6875rem] font-normal text-ink-muted min-[25rem]:text-xs">
      <span aria-hidden="true">
        {isMin ? 'min(' : null}
        {parts.map((part, index) => (
          <span key={part.label}>
            {index === 0 ? null : separator}
            <PartText part={part} />
          </span>
        ))}
        {isMin ? ')' : null}
      </span>
      <span className="sr-only">{partsSentence(parts)}</span>
    </span>
  )
}

function FactorRow({ line }: { line: FactorLine }) {
  return (
    <li
      className={`grid auto-rows-[1.5rem] grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-1 min-[25rem]:grid-cols-[2.25rem_minmax(0,1fr)_auto] min-[25rem]:gap-x-2 ${line.isDeciding ? 'font-bold' : ''}`}
    >
      <SeverityChip
        size="row"
        printed={line.severity === null ? null : severityText(line.severity)}
      />
      <span className="flex min-w-0">
        <FactorTerm factor={line.factor} nameClassName="truncate max-[25rem]:sr-only" />
      </span>
      <span className="text-right whitespace-nowrap">{line.value}</span>
      {line.parts.length === 0 ? null : <JudgementParts parts={line.parts} />}
    </li>
  )
}

type BlockReadoutViewProps = {
  readout: BlockReadout
  lineCount: number
  isLive: boolean
}

export function BlockReadoutView({ readout, lineCount, isLive }: BlockReadoutViewProps) {
  return (
    <Readout lines={lineCount} label="Selected block" isLive={isLive}>
      <div className="max-[25rem]:text-xs/6">
        <p className="truncate font-bold">{readout.title}</p>
        {readout.lines.length === 0 ? null : (
          <ul className="min-[25rem]:text-[0.8125rem]/6 sm:text-sm/6">
            {readout.lines.map((line) => (
              <FactorRow key={line.factor} line={line} />
            ))}
          </ul>
        )}
        <p className="truncate text-ink-muted">{readout.verdict}</p>
        {readout.notes.map((note) => (
          <p key={note} className="truncate text-ink-muted">
            {note}
          </p>
        ))}
      </div>
    </Readout>
  )
}
