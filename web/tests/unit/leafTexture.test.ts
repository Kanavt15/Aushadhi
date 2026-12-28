import { expect, test } from 'vitest'
import { brighten } from '../../src/garden/plants/leafTexture'

test('brighten scales each channel, keeps two digits and stops at white', () => {
  expect(brighten('#102030', 1)).toBe('#102030')
  expect(brighten('#040810', 0.5)).toBe('#020408')
  expect(brighten('#80ff10', 1.5)).toBe('#c0ff18')
})
