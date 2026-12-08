export class PassFormatError extends Error {
  readonly path: string

  constructor(path: string, problem: string) {
    super(`${path}: ${problem}`)
    this.name = 'PassFormatError'
    this.path = path
  }
}

export type Check<T> = (value: unknown, path: string) => T

type Shape = Readonly<Record<string, Check<unknown>>>

type ShapeOutput<S extends Shape> = { [Key in keyof S]: ReturnType<S[Key]> }

const identifier = /^[A-Za-z_$][\w$]*$/
const isoUtcTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/

export function childPath(path: string, key: string | number) {
  if (typeof key === 'number') return `${path}[${key}]`
  return identifier.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`
}

function kindOf(value: unknown) {
  if (value === null) return 'null'
  return Array.isArray(value) ? 'array' : typeof value
}

function reject(path: string, expected: string, value: unknown): never {
  throw new PassFormatError(path, `expected ${expected}, got ${kindOf(value)}`)
}

export const finiteNumber: Check<number> = (value, path) =>
  typeof value === 'number' && Number.isFinite(value)
    ? value
    : reject(path, 'a finite number', value)

export const count: Check<number> = (value, path) => {
  const number = finiteNumber(value, path)
  if (!Number.isInteger(number) || number < 0) {
    throw new PassFormatError(path, `expected a non-negative integer, got ${number}`)
  }
  return number
}

export const text: Check<string> = (value, path) =>
  typeof value === 'string' ? value : reject(path, 'a string', value)

export const flag: Check<boolean> = (value, path) =>
  typeof value === 'boolean' ? value : reject(path, 'a boolean', value)

export const isoTimestamp: Check<string> = (value, path) => {
  const timestamp = text(value, path)
  if (!isoUtcTimestamp.test(timestamp)) {
    throw new PassFormatError(path, `expected an ISO 8601 UTC timestamp, got "${timestamp}"`)
  }
  return timestamp
}

export const exactly =
  <const T extends string | number>(expected: T): Check<T> =>
  (value, path) => {
    if (value !== expected) {
      throw new PassFormatError(
        path,
        `expected ${JSON.stringify(expected)}, got ${JSON.stringify(value)}`,
      )
    }
    return expected
  }

export const nullable =
  <T>(check: Check<T>): Check<T | null> =>
  (value, path) =>
    value === null ? null : check(value, path)

export const listOf =
  <T>(check: Check<T>): Check<T[]> =>
  (value, path) =>
    Array.isArray(value)
      ? value.map((item: unknown, index) => check(item, childPath(path, index)))
      : reject(path, 'an array', value)

function plainObject(value: unknown, path: string): Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Readonly<Record<string, unknown>>)
    : reject(path, 'an object', value)
}

export const shape =
  <S extends Shape>(fields: S): Check<ShapeOutput<S>> =>
  (value, path) => {
    const source = plainObject(value, path)
    const strayKey = Object.keys(source).find((key) => !Object.hasOwn(fields, key))
    if (strayKey !== undefined) throw new PassFormatError(childPath(path, strayKey), 'unknown key')
    const checked: Record<string, unknown> = {}
    for (const [key, check] of Object.entries(fields)) {
      const keyPath = childPath(path, key)
      if (!Object.hasOwn(source, key)) throw new PassFormatError(keyPath, 'missing')
      checked[key] = check(source[key], keyPath)
    }
    return checked as ShapeOutput<S>
  }

export const sameShapeFor = <const Key extends string, T>(
  keys: readonly Key[],
  check: Check<T>,
): Check<Record<Key, T>> =>
  shape(Object.fromEntries(keys.map((key) => [key, check])) as Record<Key, Check<T>>)

export const dictionary =
  <T>(checkKey: (key: string, path: string) => void, check: Check<T>): Check<Record<string, T>> =>
  (value, path) => {
    const source = plainObject(value, path)
    const checked: Record<string, T> = {}
    for (const [key, item] of Object.entries(source)) {
      const keyPath = childPath(path, key)
      checkKey(key, keyPath)
      checked[key] = check(item, keyPath)
    }
    return checked
  }
