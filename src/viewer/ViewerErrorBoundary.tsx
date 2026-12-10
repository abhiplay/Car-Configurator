import { Component, type ReactNode } from 'react';

/** Catches a failed load or render inside the 3D scene and shows `fallback` (or nothing) instead. */
export class ViewerErrorBoundary extends Component<
  { children: ReactNode; onError: () => void; fallback?: ReactNode; label?: string },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error(this.props.label ?? '3D viewer failed', error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
