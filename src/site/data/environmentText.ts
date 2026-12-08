import { machineTextOf } from '../../results/environment.ts'
import type { PassEnvironment } from '../../results/passTypes.ts'

const versionSeparator = '.'
const detailSeparator = ', '

export function browserShortText({ browser }: PassEnvironment) {
  const [name, ...rest] = browser.split(' ')
  const major = rest.join(' ').split(versionSeparator)[0]
  return major === undefined || major === '' ? browser : `${name} ${major}`
}

export function machineShortText(environment: PassEnvironment) {
  return machineTextOf(environment).split(detailSeparator).slice(0, 2).join(detailSeparator)
}
