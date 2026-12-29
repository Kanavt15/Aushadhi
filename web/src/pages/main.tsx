import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { isPlantId } from '../plants'
import '../ui/base.css'
import './pages.css'
import { PlantIndex } from './PlantIndex'
import { PlantPage } from './PlantPage'

// plants/index.html is copied to plants/<id>/ when the site is built, so the address says which plant to show.
const id = location.pathname.split('/').filter(Boolean).at(-1)
createRoot(document.getElementById('root')!).render(<StrictMode>{isPlantId(id) ? <PlantPage id={id} /> : <PlantIndex />}</StrictMode>)
