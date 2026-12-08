import { presences } from '../../../core/types.ts'
import type { Presence } from '../../../core/types.ts'
import { followedCount } from '../../../core/users.ts'
import { countText } from '../../format/numberText.ts'
import { initialPresenceOf } from '../facts/scheduleFacts.ts'

const presenceLooks: Readonly<Record<Presence, string>> = {
  available: 'bg-ink',
  away: 'bg-ink-muted',
  offline: 'bg-line-strong',
}

export function PresenceBar({ userCount }: { userCount: number }) {
  const counts = initialPresenceOf(userCount)
  return (
    <figure className="max-w-xl space-y-2">
      <div aria-hidden="true" className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {presences.map((presence) => (
          <span
            key={presence}
            className={presenceLooks[presence]}
            style={{ flexGrow: counts[presence], flexBasis: 0 }}
          />
        ))}
      </div>
      <figcaption>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem]">
          {presences.map((presence) => (
            <li key={presence} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-full ${presenceLooks[presence]}`}
              />
              <span className="font-semibold tabular-nums">{countText(counts[presence])}</span>
              {presence}
            </li>
          ))}
          <li className="text-ink-muted">
            {countText(followedCount)} followed, at the start of every run
          </li>
        </ul>
      </figcaption>
    </figure>
  )
}
