import type { Pass } from '../../results/passTypes.ts'

const revokeDelayMs = 1000

export function passFileName(pass: Pass) {
  return `${pass.id}.json`
}

export function passFileText(pass: Pass) {
  return `${JSON.stringify(pass, null, 2)}\n`
}

export function downloadPass(pass: Pass) {
  const url = URL.createObjectURL(new Blob([passFileText(pass)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = passFileName(pass)
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), revokeDelayMs)
}
