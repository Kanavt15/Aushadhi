import { useEffect } from 'react'
import { openAsk, useAsk } from '../ask/store'
import { isPlantId } from '../plants'
import { useStore } from '../store'
import { AskButton, AskPanel } from './AskPanel'
import { CompareLabels, ComparePanel } from './ComparePanel'
import { EffectsPanel } from './EffectsPanel'
import { FailedView } from './FailedView'
import { GardenView } from './GardenView'
import { links } from './links'
import { LoadingScreen } from './LoadingScreen'
import { PlantBar } from './PlantBar'
import { PlantCard } from './PlantCard'
import { TimeSlider } from './TimeSlider'

export function App() {
  const failed = useStore(s => s.status === 'failed')
  const plant = useStore(s => s.plant)
  const comparing = useStore(s => s.compared.length > 0)
  const asking = useAsk(s => s.open)
  useLink()
  if (failed) return <><FailedView /><AskPanel /></>
  return (
    <>
      <GardenView />
      <header>
        <div>
          <h1>Aushadhi</h1>
          {!plant && !asking && !comparing && <p>Ask a question, and the garden shows you the answer and its source. Or drag to look around, and choose a plant below.</p>}
        </div>
        <div className="tools">
          <AskButton />
          <a className="button" href={links.plants}>Plants</a>
          <EffectsPanel />
        </div>
      </header>
      <CompareLabels />
      {!asking && <PlantCard />}
      {!asking && <ComparePanel />}
      <footer className={asking || comparing ? 'band asking' : 'band'}>
        <PlantBar />
        <TimeSlider />
      </footer>
      <LoadingScreen />
      <AskPanel />
    </>
  )
}

/** A plant page links here with ?plant=neem, and with &ask=1 to ask about it. */
function useLink() {
  const garden = useStore(s => s.garden)
  useEffect(() => {
    if (new URLSearchParams(location.search).has('ask')) void openAsk()
  }, [])
  useEffect(() => {
    const plant = new URLSearchParams(location.search).get('plant')
    if (garden && isPlantId(plant)) garden.flyTo(plant)
  }, [garden])
}
