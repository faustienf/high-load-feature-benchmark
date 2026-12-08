function isObjectLike(value: unknown): value is object {
  return typeof value === 'object' && value !== null
}

export function sameItems(left: readonly unknown[], right: readonly unknown[]) {
  if (left.length !== right.length) return false
  for (let index = 0; index < left.length; index += 1) {
    if (!Object.is(left[index], right[index])) return false
  }
  return true
}

function sameOwnValues(left: object, right: object) {
  const keys = Object.keys(left)
  if (keys.length !== Object.keys(right).length) return false
  for (const key of keys) {
    if (!Object.hasOwn(right, key)) return false
    if (!Object.is(Reflect.get(left, key), Reflect.get(right, key))) return false
  }
  return true
}

export function shallowEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (!isObjectLike(left) || !isObjectLike(right)) return false
  if (Array.isArray(left) && Array.isArray(right)) return sameItems(left, right)
  if (Array.isArray(left) || Array.isArray(right)) return false
  return sameOwnValues(left, right)
}

export function shallowEqualLists(left: readonly unknown[], right: readonly unknown[]) {
  if (left.length !== right.length) return false
  return left.every((value, index) => shallowEqual(value, right[index]))
}
