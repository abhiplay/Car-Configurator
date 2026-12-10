import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/open-sans/400.css'
import '@fontsource/open-sans/600.css'
import '@fontsource/open-sans/700.css'
import './index.css'
import App from './App.tsx'

// The production build prerenders the default configuration into #root (scripts/prerender.mjs), so
// the page shows before this script runs. We render fresh over it instead of hydrating: a returning
// visitor's saved draft (localStorage) differs from the prerendered defaults, which would be a
// hydration mismatch. The swap is invisible because both render the same layout.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
