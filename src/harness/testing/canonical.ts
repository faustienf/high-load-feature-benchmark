export function toCanonicalJson(value: unknown): string {
  if (value === undefined) throw new TypeError('undefined has no canonical JSON form')
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new TypeError(`non-finite number ${value} has no canonical JSON form`)
  }
  if (typeof value !== 'object' || value === null) return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(toCanonicalJson).join(',')}]`
  const members = Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${toCanonicalJson(Reflect.get(value, key))}`)
  return `{${members.join(',')}}`
}

export async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
