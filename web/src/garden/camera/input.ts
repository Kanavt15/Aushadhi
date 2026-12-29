import type { CameraRig } from './rig'

/** What a visitor's hand can do to a camera. */
type Turnable = Pick<CameraRig, 'orbit' | 'zoom'>

const KEYS: Record<string, (rig: Turnable) => void> = {
  ArrowLeft: rig => rig.orbit(-0.1, 0),
  ArrowRight: rig => rig.orbit(0.1, 0),
  ArrowUp: rig => rig.orbit(0, 0.06),
  ArrowDown: rig => rig.orbit(0, -0.06),
  '+': rig => rig.zoom(0.9),
  '=': rig => rig.zoom(0.9),
  '-': rig => rig.zoom(1.1),
}

/** Drag, pinch, wheel and keyboard. All listeners end when the signal aborts. */
export function connectInput(canvas: HTMLCanvasElement, rig: Turnable, signal: AbortSignal) {
  const pointers = new Map<number, [x: number, y: number]>()
  let pinch = 0
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    pinch = 0
  }, { signal })
  canvas.addEventListener('pointermove', e => {
    const last = pointers.get(e.pointerId)
    if (!last) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (pointers.size === 1) {
      rig.orbit(-(e.clientX - last[0]) * 0.005, (e.clientY - last[1]) * 0.004)
      return
    }
    const [a, b] = [...pointers.values()], spread = Math.hypot(a![0] - b![0], a![1] - b![1])
    if (pinch) rig.zoom(pinch / spread)
    pinch = spread
  }, { signal })
  for (const type of ['pointerup', 'pointercancel'] as const)
    canvas.addEventListener(type, e => {
      pointers.delete(e.pointerId)
      pinch = 0
    }, { signal })
  canvas.addEventListener('wheel', e => {
    e.preventDefault()
    rig.zoom(Math.exp(e.deltaY * 0.001))
  }, { passive: false, signal })
  canvas.addEventListener('keydown', e => {
    const move = KEYS[e.key]
    if (!move) return
    e.preventDefault()
    move(rig)
  }, { signal })
}
