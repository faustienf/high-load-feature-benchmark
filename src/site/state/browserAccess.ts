export type UrlAccess = {
  readSearch: () => string
  replaceSearch: (search: string) => void
}

export type KeyValueStorage = {
  read: (key: string) => string | null
  write: (key: string, value: string | null) => void
}

export const browserUrl: UrlAccess = {
  readSearch: () => window.location.search,
  replaceSearch: (search) => {
    const url = new URL(window.location.href)
    url.search = search
    window.history.replaceState(window.history.state, '', url)
  },
}

export const browserStorage: KeyValueStorage = {
  read: (key) => {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  write: (key, value) => {
    try {
      if (value === null) {
        window.localStorage.removeItem(key)
      } else {
        window.localStorage.setItem(key, value)
      }
    } catch {
      return
    }
  },
}

export function readParam(search: string, name: string) {
  return new URLSearchParams(search).getAll(name).at(-1) ?? null
}

export function withParam(search: string, name: string, value: string | null) {
  const params = new URLSearchParams(search)
  if (value === null) {
    params.delete(name)
  } else {
    params.set(name, value)
  }
  const query = params.toString().replaceAll('%2C', ',')
  return query === '' ? '' : `?${query}`
}
