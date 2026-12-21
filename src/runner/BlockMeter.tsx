import type { CSSProperties } from 'react'

function meterVariables(share: number, fill: string): CSSProperties {
  const shownShare = Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0
  const variables: Record<string, string> = {
    '--meter-value': `${Math.round(shownShare * 10000) / 100}%`,
    '--meter-fill': fill,
  }
  return variables
}

type BlockMeterProps = { share: number; fill: string; className: string }

export function BlockMeter({ share, fill, className }: BlockMeterProps) {
  return (
    <span
      aria-hidden="true"
      className={`block meter-blocks ${className}`}
      style={meterVariables(share, fill)}
    />
  )
}
