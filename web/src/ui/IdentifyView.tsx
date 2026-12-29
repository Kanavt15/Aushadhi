import { useEffect, useState } from 'react'
import { identify, type Identified } from '../leaf/identify'
import { plantById } from '../plants'
import { useStore } from '../store'

type State = { step: 'idle' | 'working' | 'failed' } | { step: 'done'; result: Identified }

/** Names a plant from a photo. The warning about eating is always on screen, whatever the result. */
export function IdentifyView() {
  const garden = useStore(s => s.garden)
  const [state, setState] = useState<State>({ step: 'idle' })
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  useEffect(() => {
    if (!photo) return
    const url = URL.createObjectURL(photo)
    setPreview(url)
    setState({ step: 'working' })
    let left = false
    identify(photo)
      .then(result => !left && setState({ step: 'done', result }))
      .catch((error: unknown) => {
        console.warn('The photo could not be read.', error)
        if (!left) setState({ step: 'failed' })
      })
    return () => {
      left = true
      URL.revokeObjectURL(url)
    }
  }, [photo])

  return (
    <article className="identify" aria-label="Identify a plant">
      <p>Choose a photo of one plant, close up, with its leaves in the middle. It is read on this device and not sent anywhere.</p>
      <label className="choose button primary">
        {photo ? 'Choose another photo' : 'Choose a photo'}
        <input type="file" accept="image/*" onChange={e => setPhoto(e.target.files?.[0] ?? null)} />
      </label>
      {!photo && <p className="note">The first photo downloads about 40 MB, once. It knows only the 30 plants of this garden.</p>}
      {photo && <img src={preview} alt="Your photo" />}
      <div aria-live="polite">
        {state.step === 'working' && <p className="note">Looking at the photo…</p>}
        {state.step === 'failed' && <p>This photo could not be read. Please try another one.</p>}
        {state.step === 'done' && (
          <>
            <h3>{state.result.sure ? `This may be ${plantById(state.result.guesses[0]!.plant).name}` : 'Not sure'}</h3>
            {!state.result.sure && <p>It may be a plant that is not in this garden. These are only the closest ones:</p>}
            <ol className="guesses">
              {state.result.guesses.map(({ plant, confidence }) => (
                <li key={plant}>
                  <button disabled={!garden} onClick={() => garden?.flyTo(plant)}>
                    {plantById(plant).name} <i lang="la">{plantById(plant).botanicalName}</i>
                    <span>{Math.round(confidence * 100)}%</span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
      <p className="safety">Never eat or use a plant because of this result. It can be wrong, and some poisonous plants look like harmless ones. Ask someone who knows plants.</p>
    </article>
  )
}
