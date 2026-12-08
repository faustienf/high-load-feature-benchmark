import { periodicStreams } from '../../../core/ticks.ts'
import type { StreamName } from '../../../core/ticks.ts'

export function periodicStream(stream: StreamName) {
  return periodicStreams.find((periodic) => periodic.stream === stream)
}

export function periodMsOf(stream: Exclude<StreamName, 'score'>) {
  return periodicStream(stream)?.periodMs(1) ?? 0
}
