import type { ReactNode } from 'react'
import type { AppSize } from '../../core/appLoad.ts'
import { formatCount } from './viewProps.ts'

export function AppAreaView({ app, children }: { app: AppSize; children: ReactNode }) {
  return (
    <footer className="rounded-xl bg-board-card px-3 py-1.5 text-board-ink-dim">
      Rest of the app, hidden: {formatCount(app.features)} features, {formatCount(app.components)}{' '}
      components reading {formatCount(app.subscriptions)} values, {formatCount(app.sideEffects)}{' '}
      side effects
      <div hidden>{children}</div>
    </footer>
  )
}
