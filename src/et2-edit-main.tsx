import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { claimFsidxMainWindowName } from './lib/named-window'
import { Et2EditPage } from './pages/Et2EditPage'

claimFsidxMainWindowName()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Et2EditPage />
  </StrictMode>,
)