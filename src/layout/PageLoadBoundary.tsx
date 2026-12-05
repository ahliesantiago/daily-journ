import { Component, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

type Props = { path: string; children: ReactNode }

/** Offers a reload when a page can't be shown, such as when its file can't be downloaded */
export class PageLoadBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(previous: Props) {
    // Another page gets a fresh try
    if (previous.path !== this.props.path && this.state.failed) this.setState({ failed: false })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="pt-14 md:pt-0">
        <p className="mb-3">This page couldn't be shown. Check your connection and reload.</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </div>
    )
  }
}
