function describeThrown(thrown: unknown) {
  if (thrown instanceof Error) return `${thrown.name}: ${thrown.message}`
  return String(thrown)
}

export function watchFailures(onFailure: (reason: string) => void): () => void {
  const onError = (event: ErrorEvent) => {
    onFailure(`uncaught error: ${describeThrown(event.error ?? event.message)}`)
  }
  const onRejection = (event: PromiseRejectionEvent) => {
    onFailure(`unhandled rejection: ${describeThrown(event.reason)}`)
  }
  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onRejection)
  return () => {
    window.removeEventListener('error', onError)
    window.removeEventListener('unhandledrejection', onRejection)
  }
}
