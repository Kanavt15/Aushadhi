import { Color } from 'three'
import { expect, test } from 'vitest'
import { KEYS } from '../../src/garden/world/skyKeys'
import { sampleTime } from '../../src/garden/world/timeOfDay'

test('each row of the table is reached exactly at its own time', () => {
  for (const key of KEYS) {
    const now = sampleTime(key.t)
    expect(now.label).toBe(key.label)
    expect(now.number('sunPower')).toBeCloseTo(key.sunPower)
    expect(now.number('elevation')).toBeCloseTo(key.elevation)
    expect(now.colour('horizon').getHex()).toBe(new Color(key.horizon).getHex())
  }
})

test('night only grows from golden hour to night', () => {
  let last = 0
  for (let t = 0.64; t <= 1; t += 0.01) {
    const night = sampleTime(t).number('night')
    expect(night).toBeGreaterThanOrEqual(last)
    last = night
  }
})

test('times outside the slider are held at its ends', () => {
  expect(sampleTime(-1).label).toBe('Dawn')
  expect(sampleTime(9).number('night')).toBe(1)
})
