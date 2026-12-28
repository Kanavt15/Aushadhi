import { DoubleSide, InstancedBufferAttribute, MeshLambertMaterial, type BufferGeometry, type Texture, type Vector3 } from 'three'
import type { Stage } from '../core/stage'

/**
 * Leaves cut out of a texture. Each leaf carries its own light direction (aN), pointing out from the
 * middle of the plant, so the crown is lit as one soft shape. aO darkens the leaves deep inside it.
 */
export const leafMaterial = (stage: Stage, map: Texture, thin: number) =>
  stage.grow(new MeshLambertMaterial({ map, side: DoubleSide, alphaTest: 0.35, alphaToCoverage: true }), {
    vertexHead: 'attribute vec3 aN;attribute float aO;varying float vO;',
    fragmentHead: 'varying float vO;',
    thin,
    vertexNormal: 'transformedNormal=normalize((viewMatrix*vec4(normalize(aN+uSun*.35),0.)).xyz);',
    fragmentNormal: 'normal=normalize(vNormal);',
    vertex: /* glsl */ `
      vec3 ip=instanceMatrix[3].xyz;vO=aO;
      transformed.xz+=vec2(sin(uTime*1.5+ip.x*1.7+ip.y),cos(uTime*1.2+ip.z*1.9))*(.02+.09*vn(ip.xz*.2-uTime*.5))*position.y*uWind;`,
    color: 'diffuseColor.rgb*=vO;',
  })

/** Collects the per-leaf light direction and shade used by leafMaterial. */
export class LeafShading {
  private readonly normals: number[] = []
  private readonly shade: number[] = []

  add(normal: Vector3, shade: number) {
    this.normals.push(normal.x, normal.y, normal.z)
    this.shade.push(shade)
  }

  applyTo(leaf: BufferGeometry) {
    leaf.setAttribute('aN', new InstancedBufferAttribute(new Float32Array(this.normals), 3))
    leaf.setAttribute('aO', new InstancedBufferAttribute(new Float32Array(this.shade), 1))
    return leaf
  }
}
