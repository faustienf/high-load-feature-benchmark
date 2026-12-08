type LoadFailure = { status: 'error'; message: string }

export type Loadable<Value> =
  { status: 'loading' } | { status: 'ready'; value: Value } | LoadFailure

export type LoadableCache<Request, Value> = {
  read: (request: Request) => Loadable<Value>
  readAll: (requests: readonly Request[]) => Loadable<readonly Value[]>
  peek: (request: Request) => Loadable<Value> | null
  retry: (request: Request) => void
  subscribe: (listener: () => void) => () => void
}

type Combined<Value> = {
  parts: readonly Loadable<Value>[]
  loadable: Loadable<readonly Value[]>
}

const loading = { status: 'loading' } as const

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function combine<Value>(parts: readonly Loadable<Value>[]): Loadable<readonly Value[]> {
  const failed = parts.find((part): part is LoadFailure => part.status === 'error')
  if (failed !== undefined) return failed
  const values: Value[] = []
  for (const part of parts) {
    if (part.status !== 'ready') return loading
    values.push(part.value)
  }
  return { status: 'ready', value: values }
}

function sameParts<Value>(left: readonly Loadable<Value>[], right: readonly Loadable<Value>[]) {
  return left.length === right.length && left.every((part, index) => part === right[index])
}

export function createLoadableCache<Request, Value>(
  keyOf: (request: Request) => string,
  load: (request: Request) => Promise<Value>,
): LoadableCache<Request, Value> {
  const entries = new Map<string, Loadable<Value>>()
  const combinations = new Map<string, Combined<Value>>()
  const listeners = new Set<() => void>()

  function notify() {
    for (const listener of listeners) listener()
  }

  function start(key: string, request: Request) {
    entries.set(key, loading)
    load(request).then(
      (value) => {
        entries.set(key, { status: 'ready', value })
        notify()
      },
      (error: unknown) => {
        entries.set(key, { status: 'error', message: messageOf(error) })
        notify()
      },
    )
    return loading
  }

  function read(request: Request) {
    const key = keyOf(request)
    return entries.get(key) ?? start(key, request)
  }

  return {
    read,
    readAll: (requests) => {
      const parts = requests.map(read)
      const key = JSON.stringify(requests.map(keyOf))
      const known = combinations.get(key)
      if (known !== undefined && sameParts(known.parts, parts)) return known.loadable
      const loadable = combine(parts)
      combinations.set(key, { parts, loadable })
      return loadable
    },
    peek: (request) => entries.get(keyOf(request)) ?? null,
    retry: (request) => {
      const key = keyOf(request)
      if (entries.get(key)?.status !== 'error') return
      entries.delete(key)
      notify()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
