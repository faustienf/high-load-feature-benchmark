import { clampIndex } from '../ui/clampIndex.ts'

const stepByKey: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
}

export function indexAfterKey(key: string, current: number, count: number): number | null {
  if (count === 0) return null
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  const step = stepByKey[key]
  if (step === undefined) return null
  return clampIndex(current + step, count)
}
