import { Color, type WebGLRenderer } from 'three'
import { smooth } from '../core/math'
import type { Stage } from '../core/stage'
import type { Lights } from './lights'
import { KEYS, type Key } from './skyKeys'

type NumberKey = { [K in keyof Key]: Key[K] extends number ? K : never }[keyof Key]
type ColourKey = 'zenith' | 'horizon' | 'haze' | 'sun' | 'skyLight' | 'groundLight'

/** Blends the two nearest rows of the table for a time from 0 (dawn) to 1 (night). */
export function sampleTime(time: number) {
  const t = Math.min(1, Math.max(0, time))
  let i = 0
  while (i < KEYS.length - 2 && t > KEYS[i + 1]!.t) i++
  const a = KEYS[i]!, b = KEYS[i + 1]!, k = smooth(0, 1, (t - a.t) / (b.t - a.t))
  return {
    label: KEYS.reduce((best, key) => (Math.abs(key.t - t) < Math.abs(best.t - t) ? key : best)).label,
    number: (key: NumberKey) => a[key] + (b[key] - a[key]) * k,
    colour: (key: ColourKey, into = new Color()) => into.set(a[key]).lerp(new Color(b[key]), k),
  }
}

const CLOUD = new Color('#8d9a9f'), NIGHT_CLOUD = new Color('#1b242c')

/** Sets every light and colour. `rain`, from 0 to 1, hides the sun behind monsoon cloud and thickens the mist. */
export function applyTime(time: number, rain: number, stage: Stage, lights: Lights, renderer: WebGLRenderer) {
  const { label, number, colour } = sampleTime(time)
  const u = stage.uniforms, { sun, sky, lamp } = lights
  const elevation = (number('elevation') * Math.PI) / 180, azimuth = 0.2
  u.uSun.value.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation))
  sun.position.copy(u.uSun.value).multiplyScalar(60)
  colour('sun', sun.color)
  sun.intensity = number('sunPower') * (1 - 0.8 * rain)
  u.uSunC.value.copy(sun.color)
  colour('skyLight', sky.color)
  colour('groundLight', sky.groundColor)
  sky.intensity = number('skyPower') * 1.5 * (1 + 0.12 * rain)
  colour('zenith', u.uZen.value)
  colour('horizon', u.uHor.value)
  colour('haze', u.uHaze.value)
  u.uNight.value = number('night')
  const cloud = CLOUD.clone().lerp(NIGHT_CLOUD, number('night'))
  for (const [colour, share] of [[u.uZen.value, 0.8], [u.uHor.value, 0.72], [u.uHaze.value, 0.85], [u.uSunC.value, 0.7]] as const) colour.lerp(cloud, share * rain)
  u.uRain.value = rain
  stage.fog.color.copy(u.uHor.value)
  stage.fog.density = number('fog') + 0.012 * rain
  lamp.intensity = 5 + number('night') * 26
  renderer.toneMappingExposure = number('exposure')
  return label
}
