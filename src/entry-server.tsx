import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App.tsx';

/**
 * Build-time prerender (see scripts/prerender.mjs): renders the default configuration to HTML so
 * the header, price bar and option cards show before any JavaScript runs. The 3D car is WebGL and
 * only renders in the browser; the prerendered stage shows its "Loading vehicle…" state.
 */
export function render(): string {
  return renderToString(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
