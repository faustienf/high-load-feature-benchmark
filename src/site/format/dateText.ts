const savedDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })

type Saved = { savedAt: string }

export function savedDateText(iso: string) {
  return savedDate.format(new Date(iso))
}

export function savedRangeText(entries: readonly Saved[]) {
  const times = entries.map((entry) => Date.parse(entry.savedAt)).filter(Number.isFinite)
  if (times.length === 0) return null
  const first = Math.min(...times)
  const last = Math.max(...times)
  return first === last ? savedDate.format(first) : savedDate.formatRange(first, last)
}
