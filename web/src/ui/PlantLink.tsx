import type { ReactNode } from 'react'
import { plantById, type PlantId } from '../plants'
import { boardNames } from '../plants/names'
import { links } from './links'

/** A plant in a list: its picture and its names. Without `onPlant` it leads to the page of the plant. */
export function PlantLink({ id, onPlant, children }: { id: PlantId; onPlant?: ((id: PlantId) => void) | undefined; children?: ReactNode }) {
  const inside = (
    <>
      <img src={links.photo(id, '-small')} alt="" width="560" height="420" loading="lazy" />
      <b>{plantById(id).name}</b> <span lang="hi">{boardNames(id).join(' ')}</span>
      {children}
    </>
  )
  return onPlant ? <button className="plant-row" onClick={() => onPlant(id)}>{inside}</button> : <a className="plant-row" href={links.plant(id)}>{inside}</a>
}
