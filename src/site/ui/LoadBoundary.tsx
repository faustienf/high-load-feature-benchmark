import { Component } from 'react'
import type { ReactNode } from 'react'

type LoadBoundaryProps = {
  fallback: ReactNode
  children: ReactNode
}

type LoadBoundaryState = { hasFailed: boolean }

export class LoadBoundary extends Component<LoadBoundaryProps, LoadBoundaryState> {
  override state: LoadBoundaryState = { hasFailed: false }

  static getDerivedStateFromError(): LoadBoundaryState {
    return { hasFailed: true }
  }

  override render() {
    return this.state.hasFailed ? this.props.fallback : this.props.children
  }
}
