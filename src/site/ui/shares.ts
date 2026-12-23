function clampShare(share: number) {
  return Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0
}

export function shareOfLargest(value: number, largest: number) {
  return largest > 0 ? value / largest : 0
}

export function sharePercentText(share: number) {
  return `${Math.round(clampShare(share) * 10000) / 100}%`
}
