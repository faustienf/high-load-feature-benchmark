import { useSyncExternalStore } from 'react'

export type ChartColors = {
  text: string
  grid: string
  cursor: string
  surface: string
  band: string
}

const colorTokens: Readonly<Record<keyof ChartColors, string>> = {
  text: '--color-ink-muted',
  grid: '--color-line-strong',
  cursor: '--color-line-strong',
  surface: '--color-chart-surface',
  band: '--color-surface-raised',
}

const darkSchemeQuery = '(prefers-color-scheme: dark)'

let probe: HTMLElement | null = null
let resolved: { schemeKey: string; colors: ChartColors } | null = null

function probeElement() {
  if (probe?.isConnected) return probe
  probe = document.createElement('span')
  probe.setAttribute('aria-hidden', 'true')
  probe.style.display = 'none'
  document.body.append(probe)
  return probe
}

function resolveToken(element: HTMLElement, token: string) {
  element.style.color = `var(${token})`
  return getComputedStyle(element).color
}

function resolveColors(): ChartColors {
  const element = probeElement()
  return {
    text: resolveToken(element, colorTokens.text),
    grid: resolveToken(element, colorTokens.grid),
    cursor: resolveToken(element, colorTokens.cursor),
    surface: resolveToken(element, colorTokens.surface),
    band: resolveToken(element, colorTokens.band),
  }
}

function currentSchemeKey() {
  const chosen = document.documentElement.dataset.theme ?? 'system'
  return `${chosen}:${window.matchMedia(darkSchemeQuery).matches ? 'dark' : 'light'}`
}

export function readChartColors(): ChartColors {
  const schemeKey = currentSchemeKey()
  if (resolved?.schemeKey !== schemeKey) resolved = { schemeKey, colors: resolveColors() }
  return resolved.colors
}

export function subscribeColorScheme(listener: () => void) {
  const media = window.matchMedia(darkSchemeQuery)
  const observer = new MutationObserver(listener)
  media.addEventListener('change', listener)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => {
    media.removeEventListener('change', listener)
    observer.disconnect()
  }
}

export function useChartTheme(): ChartColors {
  return useSyncExternalStore(subscribeColorScheme, readChartColors, readChartColors)
}
