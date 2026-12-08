export function recordFromKeys<Key extends string, Value>(
  keys: readonly Key[],
  valueOf: (key: Key, index: number) => Value,
): Record<Key, Value> {
  const entries = keys.map((key, index) => [key, valueOf(key, index)] as const)
  return Object.fromEntries(entries) as Record<Key, Value>
}
