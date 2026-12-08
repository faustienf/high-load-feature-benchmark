import type { KeyboardEvent, PointerEvent } from 'react'
import { clampIndex } from '../../ui/clampIndex.ts'
import { useScrubGesture } from '../../ui/useScrubGesture.ts'

const pageStep = 5

export function nextIndexForKey(key: string, current: number, count: number) {
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      return clampIndex(current - 1, count)
    case 'ArrowRight':
    case 'ArrowUp':
      return clampIndex(current + 1, count)
    case 'PageDown':
      return clampIndex(current - pageStep, count)
    case 'PageUp':
      return clampIndex(current + pageStep, count)
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}

export function useIndexScrub(count: number, selected: number, onSelect: (index: number) => void) {
  function pickAt(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (bounds.width === 0) return
    const share = (event.clientX - bounds.left) / bounds.width
    onSelect(clampIndex(Math.floor(share * count), count))
  }

  const scrubHandlers = useScrubGesture<HTMLDivElement>({
    onScrub: pickAt,
    mouseScrubsOnPress: true,
    capturesPointer: true,
  })

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextIndexForKey(event.key, selected, count)
    if (next === null) return
    event.preventDefault()
    onSelect(next)
  }

  return { ...scrubHandlers, onKeyDown, onClick: pickAt }
}
