import { InstancedMesh, Matrix4, Mesh, Texture, Triangle, Vector3, type BufferGeometry, type Material } from 'three'
import { describe, expect, test, vi } from 'vitest'
import { createUniforms } from '../../src/garden/core/shaders'
import { Stage } from '../../src/garden/core/stage'
import { buildPlant } from '../../src/garden/plants/build'
import { Plot } from '../../src/garden/plants/plot'
import { PLANTS } from '../../src/plants'
import type { Plant } from '../../src/plants/schema'

// Leaves are painted on a canvas, which only a browser has.
vi.mock('../../src/garden/plants/leafTexture', () => ({ leafTexture: () => new Texture() }))

const partOf = (mesh: Mesh) => (mesh.material as Material).userData.part as string | undefined
const box = (g: BufferGeometry) => (g.computeBoundingBox(), g.boundingBox!.getSize(new Vector3()))
/** Stalks are copies of one thin rod, a metre long. */
const isStalk = (mesh: InstancedMesh) => Math.abs(box(mesh.geometry).y - 1) < 0.01 && box(mesh.geometry).x < 0.06
const matrixAt = (mesh: InstancedMesh, i: number) => (mesh.getMatrixAt(i, placed), placed)
const placed = new Matrix4()

interface Piece {
  triangle: Triangle
  middle: Vector3
  reach: number
}

function pieces(g: BufferGeometry, matrix: Matrix4): Piece[] {
  const { position } = g.attributes, list: Piece[] = [], corner = (i: number) => new Vector3().fromBufferAttribute(position!, g.index!.getX(i)).applyMatrix4(matrix)
  for (let i = 0; i < g.index!.count; i += 3) {
    const triangle = new Triangle(corner(i), corner(i + 1), corner(i + 2)), middle = triangle.getMidpoint(new Vector3())
    list.push({ triangle, middle, reach: Math.max(triangle.a.distanceTo(middle), triangle.b.distanceTo(middle), triangle.c.distanceTo(middle)) })
  }
  return list
}

function gap(at: Vector3, stems: readonly Piece[]) {
  const near = new Vector3()
  let least = Infinity
  for (const { triangle, middle, reach } of stems)
    if (middle.distanceTo(at) - reach < least) least = Math.min(least, triangle.closestPointToPoint(at, near).distanceTo(at))
  return least
}

describe.each(PLANTS.map(p => [p.name, p as Plant] as const))('%s', (_, plant) => {
  test('every flower and fruit grows from a stem, and none floats', () => {
    const plot = new Plot(new Stage(createUniforms(true)), plant)
    buildPlant(plot)
    const meshes = plot.group.children.filter((m): m is Mesh => m instanceof Mesh && m.visible), copies = meshes.filter(m => m instanceof InstancedMesh)
    const stems = meshes.filter(m => !(m instanceof InstancedMesh)).flatMap(m => pieces(m.geometry, new Matrix4()))
    for (const stalk of copies.filter(isStalk)) {
      // A stalk that floats does not hold anything up.
      const all = Array.from({ length: stalk.count }, (_, i) => matrixAt(stalk, i).clone())
      for (const m of all.filter((_, i) => i % Math.ceil(all.length / 24) === 0)) expect(gap(new Vector3().setFromMatrixPosition(m), stems.concat(all.filter(o => o !== m).flatMap(o => pieces(stalk.geometry, o)))), 'a stalk').toBeLessThan(0.05)
      stems.push(...all.flatMap(m => pieces(stalk.geometry, m)))
    }
    // The heart of a lotus is wide: its stamens and seeds stand around the end of the stalk.
    const most = plant.id === 'lotus' ? 0.21 : 0.05
    const blooms = copies.filter(m => ['flower', 'fruit'].includes(partOf(m)!) && !isStalk(m))
    expect(blooms.length > 0).toBe(plant.model.form === 'aquatic' || 'flower' in plant.model || 'fruit' in plant.model)
    for (const mesh of blooms)
      for (let i = 0; i < mesh.count; i += Math.ceil(mesh.count / 24))
        expect(gap(new Vector3().setFromMatrixPosition(matrixAt(mesh, i)), stems), `${partOf(mesh)} ${i}`).toBeLessThan(most)
  })
})
