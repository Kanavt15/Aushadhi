import { describe, expect, it } from 'vitest'
import { judge, planes, type Head } from '../../src/leaf/identify'

/** Two numbers for each patch, so four inputs and a constant, and three classes. */
const head = (rows: number[][], limit = 0.6): Head => ({ classes: ['neem', 'other', 'tulsi'], limit, weights: new Float32Array(rows.flat()) })
const tokens = new Float32Array([3, 0, /* patches */ 0, 4, 0, 4]) // the summary, then two patches; together [3, 0, 0, 4] of length 5

describe('naming a plant from the output of the model', () => {
  it('scales the summary and the mean of the patches, and applies the weights', () => {
    const { guesses, sure } = judge(tokens, 2, head([[0.5, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0.25], [0, 0, 0]]))
    const e = [Math.exp(3), 1, Math.exp(2)], sum = e.reduce((a, b) => a + b) // 0.6 x 10 x 0.5, and 0.8 x 10 x 0.25
    expect(guesses.map(g => g.plant)).toEqual(['neem', 'tulsi'])
    expect(guesses[0]!.confidence).toBeCloseTo(e[0]! / sum)
    expect(sure).toBe(true)
  })

  it('is not sure when the photo looks like some other plant, and never offers "other" as a name', () => {
    const { guesses, sure } = judge(tokens, 2, head([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 5, 0]]))
    expect(sure).toBe(false)
    expect(guesses.map(g => g.plant)).toEqual(['neem', 'tulsi'])
  })
})

it('pixels become planes of red, green and blue', () => {
  const out = planes(new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]))
  expect([...out].map(v => v > 0)).toEqual([true, false, false, true, false, false])
  expect(out[0]).toBeCloseTo((1 - 0.485) / 0.229)
})
