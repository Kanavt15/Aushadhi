import { BoxGeometry, CanvasTexture, Euler, Matrix4, MeshLambertMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { plantById, PLANTS, type PlantId } from '../../plants'
import { boardNames } from '../../plants/names'
import { vec } from '../core/math'
import { NO_REFLECTION, type Stage } from '../core/stage'
import { floor } from '../walk/floor'
import { standFor } from '../walk/stands'

/** One picture holds every board, so that all of them are a single draw call. */
const COLUMNS = 5, ROWS = Math.ceil(PLANTS.length / COLUMNS), CELL = { width: 400, height: 240 }
/** As many plants as can be compared. */
const MOST = 3
const WIDTH = 0.6, HEIGHT = 0.36, LEAN = -0.3

/** The middle of a plant's board. */
export function signAt({ id }: (typeof PLANTS)[number]) {
  const { at: [x, z], yaw } = standFor(id).board
  return { at: vec(x, Math.max(0, floor(x, z)) + 0.62, z), yaw }
}

/** A yellow name board beside each plant, turned toward the place where a visitor stops. */
export function buildSigns(stage: Stage) {
  const uHide = { value: Array.from({ length: MOST }, () => vec(0, 0, 0)) }
  const hooks = {
    fragmentHead: `uniform vec3 uHide[${MOST}],uOpen;`,
    color: `for(int i=0;i<${MOST};i++)if(length(vWP.xz-uHide[i].xy)<uHide[i].z)discard;if(length(vWP.xz-uOpen.xy)<uOpen.z)discard;`,
  }
  const faces: BufferGeometry[] = [], wood: BufferGeometry[] = []
  PLANTS.forEach((plant, i) => {
    const { at, yaw } = signAt(plant)
    const upright = new Matrix4().makeRotationY(yaw).setPosition(at)
    const leaning = new Matrix4().compose(at, new Quaternion().setFromEuler(new Euler(LEAN, yaw, 0, 'YXZ')), vec(1, 1, 1))
    const face = new PlaneGeometry(WIDTH, HEIGHT).translate(0, 0, 0.013), uv = face.attributes.uv!
    const column = i % COLUMNS, row = Math.floor(i / COLUMNS)
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (column + uv.getX(k)) / COLUMNS, 1 - (row + 1 - uv.getY(k)) / ROWS)
    faces.push(face.applyMatrix4(leaning))
    wood.push(new BoxGeometry(WIDTH + 0.02, HEIGHT + 0.02, 0.022).applyMatrix4(leaning))
    for (const side of [-1, 1]) wood.push(new BoxGeometry(0.035, 1.5, 0.035).translate(side * 0.2, -0.72, -0.035).applyMatrix4(upright))
  })
  const canvas = document.createElement('canvas')
  Object.assign(canvas, { width: CELL.width * COLUMNS, height: CELL.height * ROWS })
  const names = new CanvasTexture(canvas)
  names.colorSpace = SRGBColorSpace
  names.anisotropy = 8
  write(names)
  // The lettering needs the web font, which may arrive after the garden.
  void document.fonts.load("40px 'Yatra One'", 'Aअ').then(() => write(names))

  const face = stage.mesh(mergeGeometries(faces)!, stage.grow(new MeshLambertMaterial({ map: names }), {
    ...hooks, emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*.1;', // enamel stays readable at night
  }, { uHide }), 0, 0, 0, false)
  const back = stage.mesh(mergeGeometries(wood)!, stage.grow(new MeshLambertMaterial({ color: '#1c2620' }), hooks, { uHide }))
  for (const mesh of [face, back]) mesh.layers.set(NO_REFLECTION)
  for (const g of [...faces, ...wood]) g.dispose()
  return {
    /** Takes boards away, so that they do not stand in front of the plants that the camera shows. */
    hide(ids: readonly PlantId[]) {
      uHide.value.forEach((at, i) => {
        const board = ids[i] && standFor(ids[i]).board.at
        at.set(board ? board[0] : 0, board ? board[1] : 0, board ? 0.42 : 0)
      })
    },
  }
}

function write(names: CanvasTexture) {
  const c = (names.image as HTMLCanvasElement).getContext('2d')!, { width, height } = CELL
  c.textAlign = 'center'
  PLANTS.forEach(({ id }, i) => {
    const x = (i % COLUMNS) * width, y = Math.floor(i / COLUMNS) * height
    c.fillStyle = '#ffc61a'
    c.fillRect(x, y, width, height)
    c.strokeStyle = c.fillStyle = '#13201a'
    c.lineWidth = 6
    c.strokeRect(x + 13, y + 13, width - 26, height - 26)
    const lines = boardNames(id), { name } = plantById(id)
    const line = (text: string, size: number, at: number) => {
      c.font = `${size}px 'Yatra One', sans-serif`
      const wide = c.measureText(text).width, room = width - 56
      if (wide > room) c.font = `${(size * room) / wide}px 'Yatra One', sans-serif`
      c.fillText(text, x + width / 2, y + at)
    }
    if (lines.length > 1) {
      line(lines[0]!, 48, 74)
      line(lines[1]!, 48, 134)
    } else line(lines[0]!, 64, 112)
    line(name, 60, 202)
  })
  names.needsUpdate = true
}
