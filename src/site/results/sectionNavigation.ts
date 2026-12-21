import { useSyncExternalStore } from 'react'
import { createExternalStore } from '../state/externalStore.ts'
import { scrollBehavior } from '../ui/useMediaQuery.ts'
import { loadSectionsThrough } from './lazySections.ts'
import { resultsSections, sectionPosition } from './resultsSections.ts'

const settleFrames = 2

const nothingRequested = -1

const movedSectionIds: ReadonlyMap<string, string> = new Map([
  ['headroom', resultsSections.keyMetrics.id],
  ['scaling', resultsSections.keyMetrics.id],
  ['per-second', resultsSections.heatmap.id],
  ['users-count', resultsSections.userScaling.id],
  ['results-footer', resultsSections.aboutData.id],
])

const requestedThrough = createExternalStore<number>(nothingRequested)

let hasFollowedHash = false

export function useIsSectionRequested(id: string) {
  const through = useSyncExternalStore(
    requestedThrough.subscribe,
    requestedThrough.getSnapshot,
    requestedThrough.getSnapshot,
  )
  return sectionPosition(id) <= through
}

function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}

async function afterLayoutSettles() {
  for (let frame = 0; frame < settleFrames; frame += 1) await nextFrame()
}

function focusLandmark(element: HTMLElement) {
  if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) {
    element.setAttribute('tabindex', '-1')
    element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true })
  }
  element.focus({ preventScroll: true })
}

export async function revealSection(id: string, { movesFocus = true } = {}) {
  const position = sectionPosition(id)
  if (position < 0) return
  if (position > requestedThrough.getSnapshot()) requestedThrough.set(position)
  try {
    await loadSectionsThrough(id)
  } catch {
    return
  }
  await afterLayoutSettles()
  const element = document.getElementById(id)
  if (element === null) return
  window.history.replaceState(window.history.state, '', `#${id}`)
  element.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
  if (movesFocus) focusLandmark(element)
}

export function followSectionHash() {
  if (hasFollowedHash) return
  hasFollowedHash = true
  const hashId = decodeURIComponent(window.location.hash.slice(1))
  const id = movedSectionIds.get(hashId) ?? hashId
  if (sectionPosition(id) >= 0) void revealSection(id, { movesFocus: false })
}
