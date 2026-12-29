import { plantById, type PlantId } from '../plants'
import { realPhotos, SHOWS } from '../plants/real'
import { links } from './links'

const LICENCES = { 'CC BY': 'https://creativecommons.org/licenses/by/4.0/', CC0: 'https://creativecommons.org/publicdomain/zero/1.0/' }

/** What the plant looks like outside the 3D garden. */
export function RealPhotos({ id }: { id: PlantId }) {
  const { name } = plantById(id)
  return (
    <section className="real" aria-labelledby="real">
      <h2 id="real">{name} in real life</h2>
      <ul>
        {realPhotos(id).map(({ shows, by, licence, link }, i) => (
          <li key={link}>
            <img src={links.real(id, i + 1)} alt={`${SHOWS[shows]} of ${name}`} width="640" height="480" loading="lazy" />
            <p>
              <b>{SHOWS[shows]}</b> <a href={link} target="_blank" rel="noreferrer">{by ? `Photo by ${by}` : 'Photo on iNaturalist'}</a>, <a href={LICENCES[licence]} target="_blank" rel="noreferrer">{licence}</a>
            </p>
          </li>
        ))}
      </ul>
      <p className="made">From iNaturalist, cropped and made smaller. Many plants look alike, so do not pick a wild plant because it matches a photo.</p>
    </section>
  )
}
