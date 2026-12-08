import { SeverityChip } from '../../palette/SeverityChip.tsx'
import { Readout } from '../../ui/Readout.tsx'
import { severityText } from '../../format/severityText.ts'
import type { BlockReadout, FactorLine, JudgementPart } from './blockReadout.ts'

function PartText({ part }: { part: JudgementPart }) {
  const severity = part.severity === null ? '' : `: ${severityText(part.severity)}`
  return (
    <span className={part.isCounted ? 'font-semibold text-ink' : undefined}>
      {part.label}
      {severity}
    </span>
  )
}

function JudgementParts({ parts }: { parts: readonly JudgementPart[] }) {
  return (
    <span className="col-start-2 col-end-4 truncate text-xs font-normal text-ink-muted">
      {parts.map((part, index) => (
        <span key={part.label}>
          {index === 0 ? null : ' · '}
          <PartText part={part} />
        </span>
      ))}
    </span>
  )
}

function FactorRow({ line }: { line: FactorLine }) {
  return (
    <li
      className={`grid auto-rows-[1.5rem] grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-2 ${line.isDeciding ? 'font-semibold' : ''}`}
    >
      <SeverityChip
        size="row"
        printed={line.severity === null ? null : severityText(line.severity)}
      />
      <span className="truncate">{line.label}</span>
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
      <p className="truncate font-semibold">{readout.title}</p>
      {readout.lines.length === 0 ? null : (
        <ul>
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
    </Readout>
  )
}
