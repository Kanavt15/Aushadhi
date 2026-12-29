import { useEffect, useRef } from 'react'
import { plantById } from '../plants'
import { useStore } from '../store'

/** The name of the plant under the mouse, beside the pointer. */
export function HoverName() {
  const hovered = useStore(s => s.hovered), tag = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const follow = (e: PointerEvent) => tag.current && (tag.current.style.translate = `${e.clientX + 16}px ${e.clientY + 18}px`)
    addEventListener('pointermove', follow)
    return () => removeEventListener('pointermove', follow)
  }, [])
  return <span ref={tag} className="hover-name" hidden={!hovered} aria-hidden="true">{hovered && plantById(hovered).name}</span>
}
