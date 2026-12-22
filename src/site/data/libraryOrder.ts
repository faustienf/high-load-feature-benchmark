const shownFirst: readonly string[] = [
  'reatom',
  'zustand',
  'jotai',
  'nanostores',
  'redux',
  'xstate',
  'tanstack-query',
]

function rankOf(technology: string) {
  const rank = shownFirst.indexOf(technology)
  return rank === -1 ? shownFirst.length : rank
}

export function inLibraryOrder(technologies: readonly string[]): string[] {
  return technologies.toSorted((left, right) => rankOf(left) - rankOf(right))
}
