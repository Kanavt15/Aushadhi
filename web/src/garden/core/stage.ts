import {
  FogExp2, InstancedMesh, Mesh, Scene,
  type BufferGeometry, type Color, type IUniform, type Material, type Matrix4,
} from 'three'
import { NOISE, type Uniforms } from './shaders'

/** Snippets of GLSL added to a built-in material. Each one runs just after the three.js step it names. */
export interface ShaderHooks {
  vertexHead?: string
  vertexNormal?: string
  vertex?: string
  fragmentHead?: string
  fragmentNormal?: string
  color?: string
  emissive?: string
  /** Leaves are thin: how strongly they glow when the sun is behind them. */
  thin?: number
}

export interface Instance {
  matrix: Matrix4
  color?: Color
}

interface InstanceOptions {
  cast?: boolean
  layer?: number
}

/** Objects on this layer are drawn by the camera but skipped by the pond's mirror pass. */
export const NO_REFLECTION = 1

/** The scene, plus the few ways the garden adds things to it. */
export class Stage {
  readonly scene = new Scene()
  readonly fog = new FogExp2('#ffffff', 0.02)

  constructor(readonly uniforms: Uniforms) {
    this.scene.fog = this.fog
  }

  /**
   * Extends a built-in material. The hooks remove nothing, so shadows and lights still work.
   * `own` holds values that belong to this material alone, on top of the shared ones.
   */
  grow<M extends Material>(material: M, hooks: ShaderHooks = {}, own: Record<string, IUniform> = {}): M {
    // Materials with the same hooks share one compiled shader, so 30 plants need only a handful.
    const key = JSON.stringify(hooks)
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms, own)
      const after = (source: string, chunk: string, code?: string) =>
        code ? source.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`) : source

      let vertex = after(shader.vertexShader, 'common', `uniform float uTime,uWind;uniform vec3 uSun;${NOISE}${hooks.vertexHead ?? ''}`)
      vertex = after(vertex, 'defaultnormal_vertex', hooks.vertexNormal)
      vertex = after(vertex, 'begin_vertex', hooks.vertex)

      let fragment = after(shader.fragmentShader, 'common', hooks.fragmentHead)
      fragment = after(fragment, 'color_fragment', hooks.color)
      fragment = after(fragment, 'normal_fragment_begin', hooks.fragmentNormal)
      fragment = after(fragment, 'emissivemap_fragment', hooks.emissive)
      // The glow scales direct light, so a leaf in shadow does not glow.
      if (hooks.thin)
        fragment = after(fragment, 'lights_fragment_end',
          `reflectedLight.directDiffuse*=1.+uBack*${hooks.thin.toFixed(1)}*pow(max(dot(-normalize(vViewPosition),normalize((viewMatrix*vec4(uSun,0.)).xyz)),0.),3.);`)

      shader.vertexShader = vertex
      shader.fragmentShader = fragment
    }
    // Without this key, three.js would reuse one compiled shader for materials with different hooks.
    material.customProgramCacheKey = () => key
    return material
  }

  mesh(geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0, cast = true) {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    this.scene.add(mesh)
    return mesh
  }

  /** Draws many copies of one shape in a single draw call. */
  instances(geometry: BufferGeometry, material: Material, list: Instance[], { cast = false, layer = 0 }: InstanceOptions = {}) {
    const mesh = new InstancedMesh(geometry, material, list.length)
    list.forEach((item, i) => {
      mesh.setMatrixAt(i, item.matrix)
      if (item.color) mesh.setColorAt(i, item.color)
    })
    mesh.castShadow = cast
    mesh.receiveShadow = true
    mesh.layers.set(layer)
    mesh.frustumCulled = false
    this.scene.add(mesh)
    return mesh
  }
}
