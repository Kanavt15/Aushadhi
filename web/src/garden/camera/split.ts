/** How much of the picture the panels cover, in pixels. */
export interface Cover {
  left: number
  bottom: number
}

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
export function splitViews(width: number, height: number, count: number, cover: Cover): View[] {
  const free = { width: (width - cover.left) / count, height: height - cover.bottom }
  // Plant views are framed for a picture a quarter wider than it is high.
  const back = Math.min(2.3, Math.max(1, (1.25 * height) / free.width / 1.5, height / free.height))
  return Array.from({ length: count }, (_, i) => {
    const left = i ? cover.left + free.width * i : 0, right = cover.left + free.width * (i + 1)
    const middle = cover.left + free.width * (i + 0.5)
    return { left, width: right - left, shiftX: middle - (left + right) / 2, shiftY: free.height / 2 - height / 2, back }
  })
}
