export function FailurePanel({ title, message }: { title: string; message: string }) {
  return (
    <div role="alert" className="rounded-lg border border-bad bg-surface p-4 text-sm">
      <p className="font-semibold text-bad">{title}</p>
      <p className="mt-1 break-words text-ink-muted">{message}</p>
    </div>
  )
}
