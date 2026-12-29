import type { Camera, Scene, WebGLRenderer, WebGLRenderTarget } from 'three'
import { Pass } from 'three/addons/postprocessing/Pass.js'

export interface Drawn {
  camera: Camera
  /** Left edge and width as shares of the picture, from 0 to 1. */
  left: number
  width: number
}

/** Draws the scene once for each view, side by side in one picture. The effects after it then run once for all of them. */
export class ViewsPass extends Pass {
  views: Drawn[] = []
  override needsSwap = false

  constructor(private readonly scene: Scene) {
    super()
  }

  override render(renderer: WebGLRenderer, _write: WebGLRenderTarget, target: WebGLRenderTarget) {
    const auto = renderer.autoClear
    renderer.autoClear = false
    for (const { camera, left, width } of this.views) {
      const x = Math.round(left * target.width), w = Math.round((left + width) * target.width) - x
      target.viewport.set(x, 0, w, target.height)
      target.scissor.set(x, 0, w, target.height)
      target.scissorTest = this.views.length > 1
      renderer.setRenderTarget(target)
      renderer.clear() // for each view, because the graphics card may forget the samples after the one before
      renderer.render(this.scene, camera)
    }
    target.viewport.set(0, 0, target.width, target.height)
    target.scissor.set(0, 0, target.width, target.height)
    target.scissorTest = false
    renderer.autoClear = auto
  }
}
