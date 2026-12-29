/** What a visitor's hand can do. Looking around means turning the garden, or turning one's head on foot. */
export interface Hand {
  /** Pixels dragged. */
  drag(x: number, y: number): void
  zoom(factor: number): void
  /** A click or a tap that was not a drag, in pixels from the corner of the canvas. */
  tap(x: number, y: number): void
  /** The mouse rests here without a button. Null when it leaves. */
  hover(x: number, y: number): void
  leave(): void
  /** Returns true if the key did something. `down` is false when it is let go. */
  key(key: string, down: boolean, shift: boolean): boolean
  /** The window lost the keyboard, so no key is held any more. */
  release(): void
}

/** Drags shorter than this, in pixels, and quicker than this, in milliseconds, are taps. */
const TAP = { far: 9, long: 450 }
const TYPING = 'input, textarea, select, [contenteditable]'

/** Drag, pinch, wheel, tap and keyboard. All listeners end when the signal aborts. */
export function connectInput(canvas: HTMLCanvasElement, hand: Hand, signal: AbortSignal) {
  const pointers = new Map<number, [x: number, y: number]>()
  let pinch = 0, tap: { x: number; y: number; at: number } | null = null
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    pinch = 0
    tap = pointers.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null
  }, { signal })
  canvas.addEventListener('pointermove', e => {
    const last = pointers.get(e.pointerId)
    if (!last) {
      if (e.pointerType === 'mouse') hand.hover(e.offsetX, e.offsetY)
      return
    }
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > TAP.far) tap = null
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (pointers.size === 1) {
      hand.drag(e.clientX - last[0], e.clientY - last[1])
      return
    }
    const [a, b] = [...pointers.values()], spread = Math.hypot(a![0] - b![0], a![1] - b![1])
    if (pinch) hand.zoom(pinch / spread)
    pinch = spread
  }, { signal })
  canvas.addEventListener('pointerup', e => {
    if (tap && e.timeStamp - tap.at < TAP.long) hand.tap(e.offsetX, e.offsetY)
  }, { signal })
  for (const type of ['pointerup', 'pointercancel'] as const)
    canvas.addEventListener(type, e => {
      pointers.delete(e.pointerId)
      pinch = 0
      tap = null
    }, { signal })
  canvas.addEventListener('pointerleave', () => hand.leave(), { signal })
  canvas.addEventListener('wheel', e => {
    e.preventDefault()
    hand.zoom(Math.exp(e.deltaY * 0.001))
  }, { passive: false, signal })
  // Keys work wherever the focus is, except where someone types or where an arrow already moves something.
  const busy = (e: KeyboardEvent) =>
    e.ctrlKey || e.altKey || e.metaKey || !(e.target instanceof Element) || !!e.target.closest(TYPING) || (e.key.startsWith('Arrow') && e.target !== canvas && e.target !== document.body)
  addEventListener('keydown', e => {
    if (!busy(e) && hand.key(e.key, true, e.shiftKey)) e.preventDefault()
  }, { signal })
  addEventListener('keyup', e => void hand.key(e.key, false, e.shiftKey), { signal })
  addEventListener('blur', () => hand.release(), { signal })
}
