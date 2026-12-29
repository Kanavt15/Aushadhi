import { useKept } from '../kept'
import { useStore } from '../store'
import { STOPS } from '../tour/stops'
import { endTour, goTo, useTour } from '../tour/store'
import { Icon } from './Icon'
import { toggleSheet, useView, type Sheet } from './view'

/** The ways into the garden. On a phone they stand above the Ask bar, otherwise at the top right. */
export function Tools() {
  const { garden, walking } = useStore()
  const at = useTour(s => s.at), sheet = useView(s => s.sheet), kept = useKept(s => s.kept.length)
  const open = (name: Sheet) => ({ 'aria-pressed': sheet === name, onClick: () => toggleSheet(name) })
  return (
    <nav className="tools" aria-label="Garden">
      <button aria-pressed={walking && at === null} disabled={!garden} onClick={() => {
        if (at !== null) return endTour() // the visitor stays where they are, and walks on alone
        garden?.walk(!walking)
        document.querySelector('canvas')?.focus({ preventScroll: true }) // so that the keys work at once
      }}><Icon name="walk" />Walk</button>
      <button aria-pressed={at !== null} disabled={!garden} onClick={() => (at === null ? start() : endTour())}><Icon name="tour" />Tour</button>
      <button {...open('plants')}><Icon name="leaf" />Plants</button>
      <button {...open('notes')}><Icon name="keep" />Notes{kept > 0 && <b>{kept}</b>}</button>
      <button className="only-phone" {...open('map')}><Icon name="map" />Map</button>
      <button className="not-phone" {...open('picture')}><Icon name="sun" />Picture</button>
    </nav>
  )
}

/** Where the visitor left the tour, so that it can go on. */
let left = 0
useTour.subscribe(({ at }) => {
  if (at !== null) left = at === STOPS.length - 1 ? 0 : at
})
function start() {
  useView.setState({ sheet: null })
  goTo(left)
}
