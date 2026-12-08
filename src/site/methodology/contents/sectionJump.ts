import { scrollBehavior } from '../../ui/useMediaQuery.ts'

const settleMs = 2500

const scrollEndFallbackMs = 800

const userInputEvents = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const

function focusWithoutScrolling(element: HTMLElement) {
  if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) {
    element.setAttribute('tabindex', '-1')
    element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true })
  }
  element.focus({ preventScroll: true })
}

function keepInViewWhileLayoutSettles(element: HTMLElement) {
  const observer = new ResizeObserver(() => element.scrollIntoView({ block: 'start' }))
  const stop = () => {
    observer.disconnect()
    window.clearTimeout(timer)
    for (const type of userInputEvents) window.removeEventListener(type, stop)
  }
  const timer = window.setTimeout(stop, settleMs)
  for (const type of userInputEvents) window.addEventListener(type, stop, { passive: true })
  observer.observe(document.body)
}

function afterScrollEnds(run: () => void) {
  let hasRun = false
  const runOnce = () => {
    if (hasRun) return
    hasRun = true
    window.clearTimeout(fallback)
    run()
  }
  const fallback = window.setTimeout(runOnce, scrollEndFallbackMs)
  window.addEventListener('scrollend', runOnce, { once: true })
}

export function jumpToSection(id: string) {
  const element = document.getElementById(id)
  if (element === null) return
  window.history.pushState(window.history.state, '', `#${id}`)
  element.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
  focusWithoutScrolling(element)
  afterScrollEnds(() => keepInViewWhileLayoutSettles(element))
}

export function revealHashTarget() {
  const id = decodeURIComponent(window.location.hash.slice(1))
  if (id === '') return
  const element = document.getElementById(id)
  if (element === null) return
  element.scrollIntoView({ block: 'start' })
  keepInViewWhileLayoutSettles(element)
}

export function followHashChanges() {
  const onHashChange = () => {
    const element = document.getElementById(decodeURIComponent(window.location.hash.slice(1)))
    if (element !== null) afterScrollEnds(() => keepInViewWhileLayoutSettles(element))
  }
  window.addEventListener('hashchange', onHashChange)
  return () => window.removeEventListener('hashchange', onHashChange)
}
