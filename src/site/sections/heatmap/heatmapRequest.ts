import { useSyncExternalStore } from 'react'
import { resultsSections } from '../../results/resultsSections.ts'
import { createExternalStore } from '../../state/externalStore.ts'
import { scrollBehavior } from '../../ui/useMediaQuery.ts'

export type BlockAddress = {
  technology: string
  scale: number
  blockIndex: number
}

export type HeatmapRequest = {
  technology: string | null
  scale: number | null
  blockIndex: number | null
}

export const heatmapSectionId = resultsSections.heatmap.id

export const colorById = 'heatmap-color-by'

const rowSelector = '[data-heatmap-row]'

const readoutSelector = '[data-heatmap-readout]'

const revealMarginPx = 12

const noRequest: HeatmapRequest = { technology: null, scale: null, blockIndex: null }

const requestStore = createExternalStore<HeatmapRequest>(noRequest)

export function useHeatmapRequest() {
  return useSyncExternalStore(
    requestStore.subscribe,
    requestStore.getSnapshot,
    requestStore.getSnapshot,
  )
}

export function requestBlock(address: BlockAddress) {
  requestStore.set(address)
}

function stickyInsetPx() {
  return Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
}

export function revealOffset(
  top: number,
  bottom: number,
  insetTop: number,
  viewportHeight: number,
) {
  const room = viewportHeight - insetTop - 2 * revealMarginPx
  if (bottom - top <= room) return (top + bottom) / 2 - (insetTop + viewportHeight) / 2
  return top - insetTop - revealMarginPx
}

function revealSelection(section: HTMLElement) {
  const block = section.querySelector<HTMLElement>('[aria-pressed="true"]')
  if (block === null) {
    section.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
    return
  }
  const row = block.closest(rowSelector) ?? block
  const readout = section.querySelector(readoutSelector) ?? row
  const offset = revealOffset(
    row.getBoundingClientRect().top,
    readout.getBoundingClientRect().bottom,
    stickyInsetPx(),
    window.innerHeight,
  )
  window.scrollBy({ top: offset, behavior: scrollBehavior() })
  block.focus({ preventScroll: true })
}

export function showInHeatmap(technology: string, scale: number) {
  requestStore.set({ technology, scale, blockIndex: null })
  requestAnimationFrame(() => {
    const section = document.getElementById(heatmapSectionId)
    if (section !== null) revealSelection(section)
  })
}

function revealInLane(element: HTMLElement) {
  const lane = element.closest<HTMLElement>('[data-scroll-lane]')
  const chip = element.closest<HTMLElement>('label') ?? element
  if (lane !== null) lane.scrollLeft = Math.max(chip.offsetLeft - revealMarginPx, 0)
}

export function showColorBy() {
  const colorBy = document.getElementById(colorById)
  if (colorBy === null) return false
  colorBy.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
  const firstChip = colorBy.querySelector<HTMLInputElement>('input:enabled')
  if (firstChip !== null) {
    revealInLane(firstChip)
    firstChip.focus({ preventScroll: true })
  }
  return true
}
