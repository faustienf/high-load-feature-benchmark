import type { Spread } from '../../analysis/spread.ts'

export function exactSpread(value: number | null): Spread | null {
  return value === null ? null : { median: value, min: value, max: value }
}
