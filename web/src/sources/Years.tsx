import { useState } from 'react'
import { TESTED_NAMES } from '../ui/Evidence'
import { YEARS, type Tested, type Year } from './list'

/** From the ground up: tested in people first, so that those columns can be compared. */
const LAYERS: readonly Tested[] = ['people', 'mixed', 'none']
const TOP = 50, LINES = [0, 10, 20, 30, 40, 50]
const most = YEARS.reduce((a, b) => (b.all > a.all ? b : a))
const inWords = (y: Year) => `${y.year}: ${y.all} ${y.all === 1 ? 'source' : 'sources'}${y.all ? `, ${LAYERS.map(t => `${y[t]} ${TESTED_NAMES[t].toLowerCase()}`).join(', ')}` : ''}`

/** Sources by the year they were published. Each column is a button that shows only the sources of its year. */
export function Years({ chosen, onChoose }: { chosen: number | null; onChoose: (year: number | null) => void }) {
  const [near, setNear] = useState<Year | null>(null)
  return (
    <>
      <ul className="chart-key">{LAYERS.map(t => <li key={t}><i className={t} />{TESTED_NAMES[t]}</li>)}</ul>
      <div className="chart" role="group" aria-label="Sources by year of publication" onPointerLeave={() => setNear(null)}>
        {LINES.map(n => <span key={n} className="line" style={{ bottom: `${(n / TOP) * 100}%` }}><small>{n}</small></span>)}
        <div className="columns">
          {YEARS.map((y, i) => (
            <button
              key={y.year} aria-label={inWords(y)} aria-pressed={chosen === y.year} disabled={!y.all}
              onClick={() => onChoose(chosen === y.year ? null : y.year)} onPointerEnter={() => setNear(y)} onFocus={() => setNear(y)} onBlur={() => setNear(null)}
            >
              <span className="column" style={{ height: `${(y.all / TOP) * 100}%` }}>
                {y === most && <b>{y.all}</b>}
                {LAYERS.map(t => y[t] > 0 && <i key={t} className={t} style={{ flexGrow: y[t] }} />)}
              </span>
              <small className={y.year % 5 === 0 ? '' : 'odd'}>{y.year}</small>
              {near === y && (
                <span className={i > YEARS.length / 2 ? 'tip left' : 'tip'} aria-hidden="true">
                  <b>{y.year}</b>
                  {[...LAYERS].reverse().map(t => <span key={t}><i className={t} /><b>{y[t]}</b> {TESTED_NAMES[t].toLowerCase()}</span>)}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <details className="table">
        <summary>The same as a table</summary>
        <table>
          <thead><tr><th scope="col">Year</th>{LAYERS.map(t => <th key={t} scope="col">{TESTED_NAMES[t]}</th>)}<th scope="col">All</th></tr></thead>
          <tbody>{YEARS.map(y => <tr key={y.year}><th scope="row">{y.year}</th>{LAYERS.map(t => <td key={t}>{y[t]}</td>)}<td>{y.all}</td></tr>)}</tbody>
        </table>
      </details>
    </>
  )
}
