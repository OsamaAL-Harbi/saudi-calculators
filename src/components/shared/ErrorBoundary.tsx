import { Component, type ReactNode } from 'react'

interface State {
  failed: boolean
}

/** Keeps one broken widget from blanking the whole site. The fallback is passed in so it can be translated. */
export class ErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, State> {
  override state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
