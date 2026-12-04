import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { DarkmarkEmbedPage } from './pages/DarkmarkEmbedPage'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DarkmarkEmbedPage />
  </StrictMode>,
)