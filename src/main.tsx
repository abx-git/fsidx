import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { claimFsidxMainWindowName } from './lib/named-window'
import { registerFsidxServiceWorker } from './lib/pwa-register'
import { loadFsidxPlugins } from './plugins/load'

loadFsidxPlugins()
claimFsidxMainWindowName()
registerFsidxServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
