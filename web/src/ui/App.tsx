import { useEffect } from 'react'
import { isPlantId } from '../plants'
import { useStore } from '../store'
import { useTour } from '../tour/store'
import { AskBar, askNow } from './AskBar'
import { AskSheet } from './AskSheet'
import { CompareLabels, CompareSheet } from './CompareSheet'
import { FailedView } from './FailedView'
import { Finder } from './Finder'
import { GardenMap } from './GardenMap'
import { GardenView } from './GardenView'
import { HoverName } from './HoverName'
import { Icon } from './Icon'
import { coverOf } from './layout'
import { Light } from './Light'
import { links } from './links'
import { LoadingScreen } from './LoadingScreen'
import { MapSheet } from './MapSheet'
import { NotesSheet } from './NotesSheet'
import { PhotoSheet } from './PhotoSheet'
import { PictureSheet } from './PictureSheet'
import { PlantSheet } from './PlantSheet'
import { Sheet } from './Sheet'
import { Tools } from './Tools'
import { TourCard } from './TourCard'
import { useWindowSize } from './useWindowSize'
import { closeSheet, openSheet, useView, visit } from './view'
import { WalkControls } from './WalkControls'

export function App() {
  const failed = useStore(s => s.status === 'failed')
  const garden = useStore(s => s.garden), plant = useStore(s => s.plant), walking = useStore(s => s.walking)
  const sheet = useView(s => s.sheet), touring = useTour(s => (s.at === null ? null : s.there ? 'stop' : 'way'))
  const { width, height } = useWindowSize()
  useLink()
  useEffect(() => garden?.setCover(coverOf(width, height, sheet !== null, touring)), [garden, width, height, sheet, touring])
  useEffect(() => {
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && closeSheet()
    addEventListener('keydown', escape)
    return () => removeEventListener('keydown', escape)
  }, [])

  const shown =
    sheet === 'ask' ? <AskSheet />
    : sheet === 'photo' ? <PhotoSheet />
    : sheet === 'plant' && plant ? <PlantSheet key={plant} id={plant} />
    : sheet === 'plants' ? <Sheet label="Plants" title="Plants of the garden" foot={<p><a href={links.plants}>Open the list as a page</a></p>}><Finder onPlant={failed ? undefined : visit} /></Sheet>
    : sheet === 'compare' ? <CompareSheet />
    : sheet === 'notes' ? <NotesSheet />
    : sheet === 'map' ? <MapSheet />
    : sheet === 'picture' ? <PictureSheet />
    : null
  if (failed) return <div className="app" data-open={shown ? '' : undefined}><FailedView />{shown}<AskBar /></div>
  const quiet = !shown && !touring && !walking
  return (
    <div className="app" data-open={shown || touring ? '' : undefined} data-walking={walking ? '' : undefined}>
      <GardenView />
      <CompareLabels />
      <HoverName />
      <header>
        <h1>Aushadhi</h1>
        {quiet && <p>Ask a question, and the garden shows you the answer and its source.</p>}
      </header>
      <Tools />
      {sheet !== 'map' && (
        <aside className="map-card" aria-label="Map and light">
          <button className="map-open" aria-label="Open the large map" onClick={() => openSheet('map')}><Icon name="map" /></button>
          <GardenMap />
          <Light />
        </aside>
      )}
      <WalkControls />
      {quiet && <p className="try">Try <button className="link" onClick={() => askNow('Does ashwagandha help people sleep?')}>Does ashwagandha help people sleep?</button></p>}
      <AskBar />
      {shown ?? <TourCard />}
      <LoadingScreen />
    </div>
  )
}

let asked = ''
/** A shared link holds a question after the #. */
function askFromLink() {
  if (location.hash === asked) return
  asked = location.hash
  const shared = new URLSearchParams(asked.slice(1)), question = shared.get('ask'), about = shared.get('about')
  if (question) askNow(question.slice(0, 300), isPlantId(about) ? about : undefined)
}

/** A plant page links here with ?plant=neem, with &ask=1 to ask about it, or with &walk=1 to stand in front of it. */
function useLink() {
  const garden = useStore(s => s.garden)
  useEffect(() => {
    if (new URLSearchParams(location.search).has('ask')) openSheet('ask')
    askFromLink()
    addEventListener('hashchange', askFromLink)
    return () => removeEventListener('hashchange', askFromLink)
  }, [])
  useEffect(() => {
    const wanted = new URLSearchParams(location.search), plant = wanted.get('plant')
    if (!garden || !isPlantId(plant)) return
    garden.flyTo(plant)
    if (wanted.has('walk')) garden.walk(true)
  }, [garden])
}
