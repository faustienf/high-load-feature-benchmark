import { RunPanel } from './RunPanel.tsx'

export function FailurePanel({ title, message }: { title: string; message: string }) {
  return (
    <RunPanel as="div" role="alert" tint="bad" title={<span className="text-bad">{title}</span>}>
      <p className="text-sm leading-6 break-words">{message}</p>
    </RunPanel>
  )
}
