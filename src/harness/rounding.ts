export function toTenth(value: number) {
  return Math.round(value * 10) / 10
}

export function toHundredth(value: number) {
  return Math.round(value * 100) / 100
}

export const bytesPerMebibyte = 1024 * 1024
