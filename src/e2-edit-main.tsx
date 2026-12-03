import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { claimFsidxMainWindowName } from './lib/named-window'
import { E2EditPage } from './pages/E2EditPage'

claimFsidxMainWindowName()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <E2EditPage />
  </StrictMode>,
)