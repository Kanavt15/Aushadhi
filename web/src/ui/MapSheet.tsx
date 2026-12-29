import { useStore } from '../store'
import { GardenMap } from './GardenMap'
import { Light } from './Light'
import { Sheet } from './Sheet'
import { openSheet } from './view'

export function MapSheet() {
  const walking = useStore(s => s.walking)
  return (
    <Sheet label="Map" title="Map">
      <GardenMap names />
      <p>{walking ? 'Choose a plant to walk there, or tap the ground to walk to that place.' : 'Choose a plant to see it.'} The arrow is you.</p>
      <Light />
      <button onClick={() => openSheet('picture')}>Picture and controls</button>
    </Sheet>
  )
}
