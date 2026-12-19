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
      className={`rounded-full border px-2.5 py-0.5 ${isOn ? 'border-board-brand bg-board-brand text-board-on-brand' : 'border-board-rule bg-board-card text-board-ink-dim'}`}
    >
      {label}
    </span>
  )
}

export function FilterBarView({ view, rootRef }: ViewProps<'filterBar'>) {
  return (
    <div
      ref={rootRef}
      className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl bg-board-panel px-3 py-1.5"
    >
      <span className="flex items-center gap-1">
        <span className="mr-1 text-board-ink-dim">Presence</span>
        {presenceChoices.map((choice) => (
          <Chip key={choice.value} isOn={view.presence === choice.value} label={choice.label} />
        ))}
      </span>
      <span className="flex items-center gap-1">
        <span className="mr-1 text-board-ink-dim">Min score</span>
        <span className="font-semibold tabular-nums">{formatCount(view.minScore)}</span>
      </span>
      <Chip isOn={view.isFollowedOnly} label="Following only" />
      <span className="flex items-center gap-1">
        <span className="mr-1 text-board-ink-dim">Sort by</span>
        {sortChoices.map((choice) => (
          <Chip key={choice.value} isOn={view.sort === choice.value} label={choice.label} />
        ))}
      </span>
    </div>
  )
}
