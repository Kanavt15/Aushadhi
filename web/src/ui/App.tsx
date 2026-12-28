import { useStore } from '../store'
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
  if (failed) return <PlantList failed />
  return (
    <>
      <GardenView />
      <div className="shade" />
      <header>
        <div>
          <h1>Aushadhi</h1>
          {!plant && <p>A medicinal garden around a tulsi altar. Drag to look, or choose a plant.</p>}
        </div>
        <div className="tools">
          <button aria-pressed={list} onClick={() => useStore.setState({ list: !list })}>List</button>
          <EffectsPanel />
        </div>
      </header>
      <PlantCard />
      <footer>
        <PlantBar />
        <TimeSlider />
      </footer>
      <LoadingScreen />
      {list && <PlantList />}
    </>
  )
}
