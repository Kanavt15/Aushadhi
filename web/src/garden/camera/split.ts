/** Width in pixels that a panel on the left takes from the picture on a wide screen. styles.css uses the same number. */
export const PANEL = 468
/** Share of a phone's height that stays free above a panel. styles.css uses the same number. */
export const FREE_ON_PHONE = 0.42

export interface View {
  /** The strip of the picture this view fills, in pixels. */
  left: number
  width: number
  /** Where its plant should appear, measured from the middle of that strip. */
  shiftX: number
  shiftY: number
  /** How much further back to stand, so that the plant fits in the free part. */
  back: number
}

/** Divides the picture between `count` plants. The panel covers part of the first view, so its plant is moved aside. */
export function splitViews(width: number, height: number, count: number): View[] {
  const phone = width <= 760
  const panel = phone ? 0 : PANEL
  const free = { width: (width - panel) / count, height: phone ? height * FREE_ON_PHONE : height }
  // Plant views are framed for a picture a quarter wider than it is high.
  const back = Math.min(2.3, Math.max(1, (1.25 * height) / free.width / 1.5, height / free.height))
  return Array.from({ length: count }, (_, i) => {
    const left = i ? panel + free.width * i : 0, right = panel + free.width * (i + 1)
    const middle = panel + free.width * (i + 0.5)
    return { left, width: right - left, shiftX: middle - (left + right) / 2, shiftY: free.height / 2 - height / 2, back }
  })
}
