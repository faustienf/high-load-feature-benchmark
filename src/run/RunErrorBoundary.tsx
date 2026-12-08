import { Component } from 'react'
import type { ReactNode } from 'react'
import { FailurePanel } from './FailurePanel.tsx'
import { describeError } from './runSession.ts'

type RunErrorBoundaryProps = { onError(error: unknown): void; children: ReactNode }
type RunErrorBoundaryState = { error: unknown; hasFailed: boolean }

export class RunErrorBoundary extends Component<RunErrorBoundaryProps, RunErrorBoundaryState> {
  state: RunErrorBoundaryState = { error: null, hasFailed: false }

  static getDerivedStateFromError(error: unknown): RunErrorBoundaryState {
    return { error, hasFailed: true }
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error)
  }

  render() {
    if (!this.state.hasFailed) return this.props.children
    return (
      <FailurePanel title="The board failed to render" message={describeError(this.state.error)} />
    )
  }
}
