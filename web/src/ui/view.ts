import { create } from 'zustand'
import { useCheck } from '../find/check'
import type { PlantId } from '../plants'
import { useStore } from '../store'
import { useTour } from '../tour/store'

/** What the sheet beside the garden shows. Only one thing at a time. */
export type Sheet = 'plant' | 'ask' | 'photo' | 'plants' | 'compare' | 'notes' | 'map' | 'picture'

export const useView = create<{ sheet: Sheet | null; /** The way of looking through the plants. */ by: 'place' | 'topic' | 'check' }>(() => ({ sheet: null, by: 'place' }))
export const openSheet = (sheet: Sheet) => useView.setState({ sheet })

/** Closes the sheet, and puts away what it was about. */
export function closeSheet() {
  const { sheet } = useView.getState(), { garden, plant, compared } = useStore.getState()
  // Two plants stay side by side until their own sheet is closed.
  useView.setState({ sheet: compared.length && sheet !== 'compare' ? 'compare' : null })
  if (garden && ((sheet === 'plant' && plant) || (sheet === 'compare' && compared.length))) garden.flyTo(null)
}
export function toggleSheet(sheet: Sheet) {
  if (useView.getState().sheet === sheet) closeSheet()
  else openSheet(sheet)
}

/** Opens the check of risks, with a plant already in it. */
export function openCheck(plant?: PlantId) {
  if (plant) useCheck.setState(s => ({ plants: [...new Set([...s.plants, plant])] }))
  useView.setState({ sheet: 'plants', by: 'check' })
}

/** Shows a plant: on foot the visitor walks there, otherwise the camera flies. */
export function visit(plant: PlantId) {
  const { garden, walking, plant: chosen } = useStore.getState()
  if (!garden) return
  if (chosen === plant) openSheet('plant')
  else if (walking) garden.walkTo(plant)
  else garden.flyTo(plant)
}

// The garden decides which plant is chosen; the sheet follows, unless it shows an answer.
useStore.subscribe(({ plant, compared }, before) => {
  const { sheet } = useView.getState(), touring = useTour.getState().at !== null
  if (compared !== before.compared) {
    if (compared.length && sheet !== 'ask') openSheet('compare')
    else if (!compared.length && sheet === 'compare') useView.setState({ sheet: null })
  }
  if (plant === before.plant || sheet === 'ask' || sheet === 'photo') return
  if (plant && !touring) openSheet('plant')
  else if (!plant && sheet === 'plant') useView.setState({ sheet: null })
})
