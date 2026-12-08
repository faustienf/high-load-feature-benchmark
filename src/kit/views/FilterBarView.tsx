import type { PresenceFilter, SortKey } from '../../core/types.ts'
import { formatCount } from './viewProps.ts'
import type { ViewProps } from './viewProps.ts'

const presenceChoices: readonly { value: PresenceFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'away', label: 'Away' },
]

const sortChoices: readonly { value: SortKey; label: string }[] = [
  { value: 'score', label: 'Score' },
  { value: 'name', label: 'Name' },
]

function Chip({ isOn, label }: { isOn: boolean; label: string }) {
  return (
    <span
      className={`rounded-md border px-2 py-0.5 ${isOn ? 'border-accent bg-accent-soft text-ink' : 'border-line text-ink-muted'}`}
    >
      {label}
    </span>
  )
}

export function FilterBarView({ view, rootRef }: ViewProps<'filterBar'>) {
  return (
    <div
      ref={rootRef}
      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-surface px-2.5 py-1.5"
    >
      <span className="flex items-center gap-1">
        <span className="mr-1 text-ink-muted">Presence</span>
        {presenceChoices.map((choice) => (
          <Chip key={choice.value} isOn={view.presence === choice.value} label={choice.label} />
        ))}
      </span>
      <span className="flex items-center gap-1">
        <span className="text-ink-muted">Min score</span>
        <span className="font-semibold tabular-nums">{formatCount(view.minScore)}</span>
      </span>
      <Chip isOn={view.isFollowedOnly} label="Following only" />
      <span className="flex items-center gap-1">
        <span className="mr-1 text-ink-muted">Sort by</span>
        {sortChoices.map((choice) => (
          <Chip key={choice.value} isOn={view.sort === choice.value} label={choice.label} />
        ))}
      </span>
    </div>
  )
}
