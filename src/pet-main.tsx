import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import './styles/pet-entry.css'
import { PetWindow } from './room/PetWindow'

createRoot(document.getElementById('pet-root')!).render(
  <StrictMode>
    <PetWindow />
  </StrictMode>,
)
