import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon'
import { closeSheet } from './view'

/** The one panel beside the garden: a painted wall on the left, or the lower part of a phone's screen. */
export function Sheet({ label, title, top, children, foot }: {
  label: string
  /** Leave it out when `top` holds the heading. */
  title?: string
  top?: ReactNode
  children: ReactNode
  foot?: ReactNode
}) {
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => void body.current?.scrollTo(0, 0), [label])
  return (
    <section id="sheet" className="sheet" aria-label={label} tabIndex={-1}>
      <div className="sheet-top">
        {title ? <h2>{title}</h2> : top}
        <button className="close" aria-label="Close" onClick={closeSheet}><Icon name="close" /></button>
      </div>
      <div className="sheet-body" ref={body}>{children}</div>
      {foot && <div className="sheet-foot">{foot}</div>}
    </section>
  )
}
