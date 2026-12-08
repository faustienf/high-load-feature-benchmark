import { benchProtocol, benchSource, sinkName } from './protocol.ts'
import type { BenchEnvelope, BenchMessage, BenchMessageBody, BenchState } from './protocol.ts'

function readSink(): ((message: BenchMessage) => unknown) | null {
  const sink: unknown = Reflect.get(window, sinkName)
  return typeof sink === 'function' ? (message) => Reflect.apply(sink, window, [message]) : null
}

export function createMessenger(
  envelope: Pick<BenchEnvelope, 'runId' | 'technology' | 'mode'>,
): (body: BenchMessageBody) => void {
  return (body) => {
    const message: BenchMessage = {
      source: benchSource,
      protocol: benchProtocol,
      runId: envelope.runId,
      technology: envelope.technology,
      mode: envelope.mode,
      ...body,
    }
    if (window.parent !== window) window.parent.postMessage(message, window.location.origin)
    readSink()?.(message)
  }
}

export function setBenchState(state: BenchState) {
  const { dataset } = document.documentElement
  if (dataset.benchState !== state) dataset.benchState = state
}
