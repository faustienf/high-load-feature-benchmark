import { legacyPassId } from '../../results/versions.ts'
import type { PassHeader } from './publishedData.ts'

export { legacyPassId }

export function ranEarlierPorts(passId: string) {
  return passId === legacyPassId
}

export function passNameOf({ id, label }: Pick<PassHeader, 'id' | 'label'>) {
  return ranEarlierPorts(id) ? 'the legacy pass' : `the ${label} pass`
}
