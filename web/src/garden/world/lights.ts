import { DirectionalLight, HemisphereLight, PointLight } from 'three'
import type { Stage } from '../core/stage'

export function buildLights(stage: Stage) {
  const sun = new DirectionalLight('#fff', 3)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.05
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 130 })
  const sky = new HemisphereLight('#fff', '#555', 1)
  const lamp = new PointLight('#ff9a3c', 0, 14, 1.6) // the glow from the altar
  lamp.position.set(0, 1.5, 2.6)
  stage.scene.add(sun, sun.target, sky, lamp)
  return { sun, sky, lamp }
}
export type Lights = ReturnType<typeof buildLights>
