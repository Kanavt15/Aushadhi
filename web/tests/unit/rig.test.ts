import { Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import { CameraRig, poseFor } from '../../src/garden/camera/rig'
import { ground } from '../../src/garden/world/ground'
import { PLANTS, plantById, type PlantId } from '../../src/plants'

const poseOf = (id: PlantId) => {
  const plant = plantById(id), [x, z] = plant.at
  return poseFor(new Vector3(x, plant.base ?? ground(x, z), z), plant.view)
}
const rigFor = (calm: boolean, width = 1280, height = 720) => {
  const rig = new CameraRig(calm)
  rig.setSize(width, height)
  return rig
}
const run = (rig: CameraRig, seconds: number, fps = 60) => {
  for (let i = 0; i < seconds * fps; i++) rig.update(1 / fps)
  return rig.camera.position.clone()
}

describe.each(PLANTS.map(p => p.id))('flying to %s', id => {
  test('ends at the distance in its data and above the ground', () => {
    const rig = rigFor(true), pose = poseOf(id)
    rig.flyTo(pose)
    const end = run(rig, 10)
    expect(end.y).toBeGreaterThan(ground(end.x, end.z) + 0.3)
    // The ground can lift the camera a little, so allow for that.
    expect(end.distanceTo(pose.at)).toBeCloseTo(pose.distance, 0)
  })
})

test('the camera takes the same path at 30 and 120 frames a second', () => {
  const [slow, fast] = [30, 120].map(fps => {
    const rig = rigFor(true)
    rig.flyTo(poseOf('neem'))
    return run(rig, 1, fps)
  })
  expect(slow!.distanceTo(fast!)).toBeLessThan(0.01)
})

test('with reduced motion there is no opening flight and no drift', () => {
  const calm = rigFor(true), start = run(calm, 0.1)
  expect(run(calm, 20).distanceTo(start)).toBeLessThan(1e-6)
  const normal = rigFor(false), before = run(normal, 10)
  expect(run(normal, 10).distanceTo(before)).toBeGreaterThan(0.1)
})

test('a visitor cannot orbit under the ground or zoom out of the garden', () => {
  const rig = rigFor(true)
  for (let i = 0; i < 100; i++) {
    rig.orbit(0.3, -0.5)
    rig.zoom(1.5)
  }
  const far = run(rig, 10)
  expect(far.y).toBeGreaterThan(ground(far.x, far.z))
  expect(far.length()).toBeLessThan(30)
  for (let i = 0; i < 100; i++) rig.zoom(0.5)
  expect(run(rig, 10).distanceTo(new Vector3(0, 1.75, 0))).toBeGreaterThan(5.9)
})
