'use client';

/** Says so, with a way on, if the site cannot start: code that did not load, or no 3D graphics. */

import { Component, type ErrorInfo, type ReactNode } from 'react';

export class LoadGuard extends Component<{ children: ReactNode }, { hasFailed: boolean }> {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[SKYPORT] The site stopped:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <main role="alert" className="fixed inset-0 bg-black flex flex-col items-center justify-center gap-5 px-6 text-center">
        <h1 className="text-2xl font-bold text-[#e8eef5]">Skyport had to stop</h1>
        <p className="max-w-[44ch] text-[#c3cedb]">
          This can happen when the connection drops while the site loads, or when the browser has no 3D graphics (WebGL).
        </p>
        <button onClick={() => window.location.reload()} className="min-h-12 px-6 rounded-xl bg-[#00FF41] text-[#021206] font-bold">
          Try again
        </button>
      </main>
    );
  }
}
