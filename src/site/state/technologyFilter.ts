import type { KeyValueStorage, UrlAccess } from './browserAccess.ts'
import { readParam, withParam } from './browserAccess.ts'
import { createExternalStore } from './externalStore.ts'

export const technologyParam = 'tech'
export const hiddenTechnologiesKey = 'hiddenTechnologies'
export const pickedTechnologiesKey = 'pickedTechnologies'

export type TechnologySelection = readonly string[]

export type TechnologyFilter = {
  known: readonly string[]
  getSnapshot: () => TechnologySelection
  subscribe: (listener: () => void) => () => void
  toggle: (technology: string) => void
  showOnly: (technology: string) => void
  showAll: () => void
  showNone: () => void
  invert: () => void
}

function splitList(value: string) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')
}

function readStoredList(stored: string | null): string[] {
  if (stored === null) return []
  try {
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}

function inKnownOrder(known: readonly string[], picked: ReadonlySet<string>) {
  return known.filter((technology) => picked.has(technology))
}

function isPickedElsewhere(known: readonly string[], storedPicked: string | null) {
  const picked = readStoredList(storedPicked)
  return picked.length > 0 && picked.every((technology) => !known.includes(technology))
}

export function initialSelection(
  known: readonly string[],
  search: string,
  stored: string | null,
  storedPicked: string | null = null,
): TechnologySelection {
  const param = readParam(search, technologyParam)
  if (param !== null) {
    const linked = inKnownOrder(known, new Set(splitList(param)))
    return linked.length > 0 ? linked : known
  }
  const hidden = new Set(readStoredList(stored))
  const shown = known.filter((technology) => !hidden.has(technology))
  return shown.length === 0 && isPickedElsewhere(known, storedPicked) ? known : shown
}

export function storedPicked(known: readonly string[], selection: TechnologySelection) {
  return selection.length === known.length ? null : JSON.stringify(selection)
}

export function selectionParam(known: readonly string[], selection: TechnologySelection) {
  const isPartial = selection.length > 0 && selection.length < known.length
  return isPartial ? selection.join(',') : null
}

export function storedHidden(
  known: readonly string[],
  selection: TechnologySelection,
  previouslyStored: string | null,
) {
  const knownSet = new Set(known)
  const shown = new Set(selection)
  const hiddenElsewhere = readStoredList(previouslyStored).filter((id) => !knownSet.has(id))
  const hidden = [...known.filter((technology) => !shown.has(technology)), ...hiddenElsewhere]
  return hidden.length === 0 ? null : JSON.stringify(hidden)
}

export function createTechnologyFilter(
  known: readonly string[],
  url: UrlAccess,
  storage: KeyValueStorage,
): TechnologyFilter {
  const store = createExternalStore(
    initialSelection(
      known,
      url.readSearch(),
      storage.read(hiddenTechnologiesKey),
      storage.read(pickedTechnologiesKey),
    ),
  )

  function choose(picked: ReadonlySet<string>) {
    const selection = inKnownOrder(known, picked)
    const current = store.getSnapshot()
    if (selection.join(',') === current.join(',')) return
    url.replaceSearch(
      withParam(url.readSearch(), technologyParam, selectionParam(known, selection)),
    )
    storage.write(
      hiddenTechnologiesKey,
      storedHidden(known, selection, storage.read(hiddenTechnologiesKey)),
    )
    storage.write(pickedTechnologiesKey, storedPicked(known, selection))
    store.set(selection)
  }

  return {
    known,
    getSnapshot: store.getSnapshot,
    subscribe: store.subscribe,
    toggle: (technology) => {
      const picked = new Set(store.getSnapshot())
      if (!picked.delete(technology)) picked.add(technology)
      choose(picked)
    },
    showOnly: (technology) => choose(new Set([technology])),
    showAll: () => choose(new Set(known)),
    showNone: () => choose(new Set()),
    invert: () => {
      const shown = new Set(store.getSnapshot())
      choose(new Set(known.filter((technology) => !shown.has(technology))))
    },
  }
}
