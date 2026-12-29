import { useEffect, useRef, useState } from 'react'
import { plantById } from '../plants'
import { useStore } from '../store'
import { useTour } from '../tour/store'
import { useView, visit } from './view'

const touch = matchMedia('(pointer: coarse)').matches

/** What a visitor on foot needs: how to move, and the board of the plant in front of them. */
export function WalkControls() {
  const { walking, near, plant } = useStore()
  const touring = useTour(s => s.at !== null), sheet = useView(s => s.sheet)
  if (!walking) return null
  return (
    <>
      {near && near !== plant && !touring && (
        <button className="board near" onClick={() => visit(near)}>Read about {plantById(near).name}</button>
      )}
      {touch ? !sheet && !touring && <Stick /> : !sheet && !touring && <Help />}
    </>
  )
}

/** Stays until the visitor has understood it: it goes when they have walked for a few seconds. */
function Help() {
  const garden = useStore(s => s.garden), [known, setKnown] = useState(false)
  useEffect(() => {
    if (!garden) return
    const start = garden.where()
    const timer = setInterval(() => {
      const { x, z } = garden.where()
      if (Math.hypot(x - start.x, z - start.z) > 5) setKnown(true)
    }, 1000)
    return () => clearInterval(timer)
  }, [garden])
  if (known) return null
  return (
    <p className="walk-help">
      <span className="key-block" aria-hidden="true"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>
      <span>Walk with W A S D or the arrow keys, and drag to look around. Or click the ground, and you walk there.</span>
    </p>
  )
}

/** A stick for the thumb. It stays where it is; the knob follows the finger. */
function Stick() {
  const garden = useStore(s => s.garden), knob = useRef<HTMLSpanElement>(null)
  const steer = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), half = box.width / 2
    let x = (e.clientX - box.left - half) / half, y = (e.clientY - box.top - half) / half
    const far = Math.max(1, Math.hypot(x, y))
    x /= far
    y /= far
    knob.current!.style.translate = `${x * half * 0.6}px ${y * half * 0.6}px`
    garden?.steer(-y, x)
  }
  const stop = () => {
    knob.current!.style.translate = ''
    garden?.steer(0, 0)
  }
  useEffect(() => () => garden?.steer(0, 0), [garden])
  return (
    <div
      className="stick" aria-hidden="true"
      onPointerDown={e => (e.currentTarget.setPointerCapture(e.pointerId), steer(e))}
      onPointerMove={e => e.currentTarget.hasPointerCapture(e.pointerId) && steer(e)}
      onPointerUp={stop} onPointerCancel={stop}
    ><span ref={knob} /></div>
  )
}
