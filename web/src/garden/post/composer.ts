import { HalfFloatType, Vector2, WebGLRenderTarget, type WebGLRenderer } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import type { Stage } from '../core/stage'
import { createSunShafts } from './sunShafts'
import { ViewsPass, type Drawn } from './viewsPass'

/** Scene -> bloom -> sun shafts -> tone mapping and sRGB. Half-float keeps lights brighter than white. */
export function createComposer(renderer: WebGLRenderer, stage: Stage) {
  const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, target)
  const bloom = new UnrealBloomPass(new Vector2(4, 4), 0.32, 0.7, 1.05)
  const shafts = createSunShafts(stage.uniforms)
  const views = new ViewsPass(stage.scene)
  for (const pass of [views, bloom, shafts.pass, new OutputPass()]) composer.addPass(pass)
  return {
    /** Where the scene is drawn before the effects. */
    target,
    bloom,
    shafts,
    setSize(width: number, height: number, pixelRatio: number) {
      composer.setPixelRatio(pixelRatio)
      composer.setSize(width, height)
      shafts.setAspect(width / height)
    },
    render(drawn: Drawn[], dt: number) {
      views.views = drawn
      composer.render(dt)
    },
    dispose() {
      for (const pass of composer.passes) pass.dispose()
      composer.dispose()
    },
  }
}
