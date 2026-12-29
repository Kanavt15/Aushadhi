/** The sheet's share of the screen. styles.css uses the same numbers. */
const SHEET = 468, PHONE_SHEET = 0.62
/** At a stop of the tour, and on the way to one. */
const PHONE_STOP = 0.5, PHONE_WAY = 0.32
export const PHONE = 760

/** Which part of the picture is covered, so that the garden can show a plant beside it. */
export function coverOf(width: number, height: number, sheet: boolean, tour: 'stop' | 'way' | null) {
  if (!sheet && !tour) return { left: 0, bottom: 0 }
  return width > PHONE ? { left: SHEET, bottom: 0 } : { left: 0, bottom: Math.round(height * (sheet ? PHONE_SHEET : tour === 'stop' ? PHONE_STOP : PHONE_WAY)) }
}
