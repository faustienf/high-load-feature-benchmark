import { useSyncExternalStore } from 'react'

export const mediaQueries = {
  twoColumns: '(min-width: 48rem)',
  wide: '(min-width: 64rem)',
  reducedMotion: '(prefers-reduced-motion: reduce)',
  desktopPointer: '(min-width: 48rem) and (pointer: fine)',
} as const

export type MediaQueryName = keyof typeof mediaQueries

const subscriptions = new Map<MediaQueryName, (onChange: () => void) => () => void>()

function subscriptionFor(name: MediaQueryName) {
  const known = subscriptions.get(name)
  if (known !== undefined) return known
  const subscribe = (onChange: () => void) => {
    const list = window.matchMedia(mediaQueries[name])
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }
  subscriptions.set(name, subscribe)
  return subscribe
}

export function matchesMedia(name: MediaQueryName) {
  return typeof window !== 'undefined' && window.matchMedia(mediaQueries[name]).matches
}

export function useMediaQuery(name: MediaQueryName) {
  return useSyncExternalStore(
    subscriptionFor(name),
    () => matchesMedia(name),
    () => false,
  )
}

export function scrollBehavior(): ScrollBehavior {
  return matchesMedia('reducedMotion') ? 'auto' : 'smooth'
}
