export interface Key {
  t: number
  label: string
  zenith: string
  horizon: string
  haze: string
  sun: string
  sunPower: number
  skyLight: string
  groundLight: string
  skyPower: number
  fog: number
  /** Height of the sun, or the moon at night, in degrees. */
  elevation: number
  night: number
  exposure: number
}

/** Every colour of the light comes from this table. The time slider shows its horizon colours. Kept apart from three.js, which loads later. */
export const KEYS: readonly [Key, ...Key[]] = [
  { t: 0, label: 'Dawn', zenith: '#51719f', horizon: '#f0b9a0', haze: '#ffc59a', sun: '#ffbf94', sunPower: 4.2, skyLight: '#a9b8d8', groundLight: '#5a5136', skyPower: 1.25, fog: 0.014, elevation: 9, night: 0, exposure: 0.95 },
  { t: 0.3, label: 'Midday', zenith: '#2c6cb8', horizon: '#b8d6e6', haze: '#f3f1da', sun: '#fff1d6', sunPower: 3.9, skyLight: '#a8cbea', groundLight: '#6d7a3e', skyPower: 1.35, fog: 0.006, elevation: 50, night: 0, exposure: 0.86 },
  { t: 0.64, label: 'Golden hour', zenith: '#3f78b8', horizon: '#f7c793', haze: '#ffb96a', sun: '#ffc288', sunPower: 5.2, skyLight: '#a9b9dc', groundLight: '#5f6136', skyPower: 1.45, fog: 0.0065, elevation: 9.5, night: 0, exposure: 1 },
  { t: 0.8, label: 'Dusk', zenith: '#33365f', horizon: '#c26a63', haze: '#ff7d48', sun: '#ff7a48', sunPower: 2.6, skyLight: '#7f78a6', groundLight: '#4a3840', skyPower: 1.15, fog: 0.014, elevation: 5, night: 0.45, exposure: 1.05 },
  { t: 1, label: 'Night', zenith: '#070d20', horizon: '#1d3350', haze: '#35557d', sun: '#9dbdf0', sunPower: 1.5, skyLight: '#3f5f8f', groundLight: '#141f1c', skyPower: 1, fog: 0.014, elevation: 27, night: 1, exposure: 1.15 },
]
