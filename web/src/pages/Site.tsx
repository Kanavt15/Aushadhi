import type { ReactNode } from 'react'
import { links } from '../ui/links'

const PAGES = [['Garden', links.garden], ['Plants', links.plants], ['Sources', links.sources], ['Test results', links.results]] as const

/** What every page outside the garden shares. */
export function Site({ here, children }: { here: 'Plants' | 'Sources' | 'Test results'; children: ReactNode }) {
  return (
    <>
      <header className="site-head">
        <a className="wordmark" href={links.garden}>Aushadhi</a>
        <nav aria-label="Pages">
          {PAGES.map(([name, href]) => <a key={name} href={href} aria-current={name === here ? 'page' : undefined}>{name}</a>)}
        </nav>
      </header>
      {children}
      <footer className="site-foot">
        <p>For education only. Aushadhi does not diagnose, prescribe or give doses. In an emergency, call <a href="tel:112">112</a>.</p>
        <p>The large pictures are made by the garden itself: they are models. The photographs are labelled. Do not use either to identify a wild plant.</p>
      </footer>
    </>
  )
}
