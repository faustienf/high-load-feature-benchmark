import type { KeyValueStorage, UrlAccess } from './browserAccess.ts'

export type FakeUrl = UrlAccess & { search: string; writes: number }

export type FakeStorage = KeyValueStorage & { values: Map<string, string>; writes: number }

export function fakeUrl(search = ''): FakeUrl {
  const url: FakeUrl = {
    search,
    writes: 0,
    readSearch: () => url.search,
    replaceSearch: (next) => {
      url.search = next
      url.writes += 1
    },
  }
  return url
}

export function fakeStorage(entries: Record<string, string> = {}): FakeStorage {
  const storage: FakeStorage = {
    values: new Map(Object.entries(entries)),
    writes: 0,
    read: (key) => storage.values.get(key) ?? null,
    write: (key, value) => {
      storage.writes += 1
      if (value === null) {
        storage.values.delete(key)
      } else {
        storage.values.set(key, value)
      }
    },
  }
  return storage
}
