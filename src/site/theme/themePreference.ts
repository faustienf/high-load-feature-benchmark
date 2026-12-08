export type ThemePreference = 'system' | 'light' | 'dark'

const storageKey = 'theme'
const listeners = new Set<() => void>()

export function readThemePreference(): ThemePreference {
  const theme = document.documentElement.dataset.theme
  return theme === 'light' || theme === 'dark' ? theme : 'system'
}

export function readServerThemePreference(): ThemePreference {
  return 'system'
}

export function setThemePreference(preference: ThemePreference) {
  const root = document.documentElement
  if (preference === 'system') {
    delete root.dataset.theme
  } else {
    root.dataset.theme = preference
  }
  syncThemeColor(preference)
  persistThemePreference(preference)
  for (const listener of listeners) listener()
}

function syncThemeColor(preference: ThemePreference) {
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const scheme = preference === 'system' ? meta.dataset.scheme : preference
    const color = scheme === 'dark' ? meta.dataset.dark : meta.dataset.light
    if (color !== undefined) meta.content = color
  }
}

export function subscribeThemePreference(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function persistThemePreference(preference: ThemePreference) {
  try {
    if (preference === 'system') {
      localStorage.removeItem(storageKey)
    } else {
      localStorage.setItem(storageKey, preference)
    }
  } catch {
    return
  }
}
