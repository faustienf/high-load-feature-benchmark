const tabMemoryPrefix = 'state-bench-device:'

export function readTabPass(): unknown {
  const name = window.name
  if (!name.startsWith(tabMemoryPrefix)) return null
  try {
    return JSON.parse(name.slice(tabMemoryPrefix.length))
  } catch {
    return null
  }
}

export function keepTabPass(pass: unknown) {
  window.name = `${tabMemoryPrefix}${JSON.stringify(pass)}`
}

export function forgetTabPass() {
  if (window.name.startsWith(tabMemoryPrefix)) window.name = ''
}
