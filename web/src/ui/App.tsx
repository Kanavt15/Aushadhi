import { useAsk } from '../ask/store'
import { useStore } from '../store'
import { AskButton, AskPanel } from './AskPanel'
import { CompareLabels, ComparePanel } from './ComparePanel'
import { EffectsPanel } from './EffectsPanel'
import { GardenView } from './GardenView'
import { LoadingScreen } from './LoadingScreen'
import { PlantBar } from './PlantBar'
import { PlantCard } from './PlantCard'
import { PlantList } from './PlantList'
import { TimeSlider } from './TimeSlider'

export function App() {
  const failed = useStore(s => s.status === 'failed')
  const plant = useStore(s => s.plant)
  const list = useStore(s => s.list)
  const comparing = useStore(s => s.compared.length > 0)
  const asking = useAsk(s => s.open)
  if (failed) return <><PlantList failed /><AskPanel /></>
  return (
    <>
      <GardenView />
      <div className="shade" />
      <header>
        <div>
          <h1>Aushadhi</h1>
          {!plant && !asking && !comparing && <p>Ask a question, and the garden shows you the answer and its source. Or drag to look around, and choose a plant.</p>}
        </div>
        <div className="tools">
          <AskButton />
          <button aria-pressed={list} onClick={() => useStore.setState({ list: !list })}>List</button>
          <EffectsPanel />
        </div>
      </header>
      <CompareLabels />
      {!asking && <PlantCard />}
      {!asking && <ComparePanel />}
      <footer className={asking || comparing ? 'asking' : undefined}>
        <PlantBar />
        <TimeSlider />
      </footer>
      <LoadingScreen />
      {list && <PlantList />}
      <AskPanel />
    </>
  )
}
