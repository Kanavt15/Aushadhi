import { useEffect, useRef } from 'react'
import type { Garden } from '../garden'
import { calm, connect, useStore } from '../store'

/** Holds the 3D canvas. React renders this once; after that the engine draws on its own. */
export function GardenView() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let garden: Garden | undefined, left = false
    import('../garden')
      .then(({ createGarden }) => {
        if (left) return
        garden = createGarden(host.current!, {
          time: useStore.getState().time.value,
          calm,
          label: '3D garden. Drag or use the arrow keys to look around, scroll or press plus and minus to move closer. Choose a plant to read about it.',
        })
        connect(garden)
      })
      .catch((error: unknown) => {
        console.warn('The 3D garden could not start.', error)
        if (!left) useStore.setState({ status: 'failed' })
      })
    return () => {
      left = true
      garden?.dispose()
      useStore.setState({ garden: null })
    }
  }, [])
  return <div className="garden" ref={host} />
}
