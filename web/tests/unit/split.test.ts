import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { CameraRig, poseFor } from '../../src/garden/camera/rig'
import { FREE_ON_PHONE, PANEL, splitViews } from '../../src/garden/camera/split'
import { plantById } from '../../src/plants'

describe.each([[1920, 1080], [1280, 720], [390, 844]])('plants side by side at %i x %i', (width, height) => {
  it.each([2, 3])('%i views fill the picture without gaps', count => {
    const views = splitViews(width, height, count)
    expect(views[0]!.left).toBe(0)
    views.reduce((end, v) => (expect(v.left).toBeCloseTo(end), v.left + v.width), 0)
    expect(views.at(-1)!.left + views.at(-1)!.width).toBeCloseTo(width)
  })

  it('each plant lands in the middle of its part that no panel covers', () => {
    const views = splitViews(width, height, 2), phone = width <= 760, panel = phone ? 0 : PANEL
    views.forEach((view, i) => {
      const rig = new CameraRig(true), plant = plantById('ashwagandha'), at = new Vector3(plant.at[0], 0.3, plant.at[1])
      rig.setSize(width, height, view)
      rig.flyTo(poseFor(at, plant.view))
      for (let n = 0; n < 600; n++) rig.update(1 / 60)
      const p = at.clone().setY(at.y + plant.view.lift).project(rig.camera)
      const free = (width - panel) / 2
      expect(view.left + (p.x * 0.5 + 0.5) * view.width).toBeCloseTo(panel + free * (i + 0.5), 0)
      expect((0.5 - p.y * 0.5) * height).toBeCloseTo((phone ? height * FREE_ON_PHONE : height) / 2, 0)
    })
  })
})
