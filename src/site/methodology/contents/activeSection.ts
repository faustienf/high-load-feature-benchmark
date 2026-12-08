export type SectionTop = { id: string; top: number }

export type ReadingPosition = {
  readingLine: number
  isAtBottom: boolean
}

export function pickActiveSection(
  tops: readonly SectionTop[],
  { readingLine, isAtBottom }: ReadingPosition,
): string | null {
  if (tops.length === 0) return null
  if (isAtBottom) return tops.at(-1)?.id ?? null
  let active = tops[0]?.id ?? null
  for (const { id, top } of tops) {
    if (top <= readingLine) active = id
  }
  return active
}
