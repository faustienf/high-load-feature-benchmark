import { presences } from '../../../core/types.ts'
import { followedCount } from '../../../core/users.ts'
import { countText } from '../../format/numberText.ts'
import { Meter } from '../../ui/Meter.tsx'
import { initialPresenceOf } from '../facts/scheduleFacts.ts'

const meterFill = 'var(--color-ink)'

export function PresenceBar({ userCount }: { userCount: number }) {
  const counts = initialPresenceOf(userCount)
  const total = presences.reduce((sum, presence) => sum + counts[presence], 0)
  return (
    <figure className="max-w-xl space-y-1">
      <ul className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 text-sm leading-6">
        {presences.map((presence) => (
          <li key={presence} className="col-span-3 grid grid-cols-subgrid items-center">
            <span className="text-ink-muted">{presence}</span>
            <Meter
              share={total === 0 ? 0 : counts[presence] / total}
              fill={meterFill}
              className="h-2.5 w-full"
            />
            <span className="text-right font-bold">{countText(counts[presence])}</span>
          </li>
        ))}
      </ul>
      <figcaption className="text-xs leading-5 text-ink-muted sm:text-[0.8125rem]">
        {countText(followedCount)} followed, at the start of every run
      </figcaption>
    </figure>
  )
}
