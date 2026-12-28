import { ACESFilmicToneMapping, PCFSoftShadowMap, WebGLRenderer, type Material, type Mesh, type Texture } from 'three'
import { isPlantId, plantById, PLANTS, type PlantId } from '../plants'
import { connectInput } from './camera/input'
import { CameraRig } from './camera/rig'
import { QualityController, TIERS } from './core/quality'
import { random } from './core/rng'
import { createUniforms, installMist } from './core/shaders'
import { Stage } from './core/stage'
import { buildPlant } from './plants/build'
import { createComposer } from './post/composer'
import type { Effect, Garden, GardenEvents } from './types'
import { buildAltar } from './world/altar'
import { buildGrass } from './world/grass'
import { buildGround } from './world/ground'
import { buildLamps } from './world/lamps'
import { buildLights } from './world/lights'
import { buildParticles } from './world/particles'
import { buildSky } from './world/sky'
import { applyTime } from './world/timeOfDay'
import { buildWater } from './world/water'
import { buildWildflowers } from './world/wildflowers'

export type * from './types'

export interface GardenOptions {
  time: number
  /** The visitor prefers reduced motion: no opening flight, camera drift or wind. */
  calm: boolean
  label: string
}

installMist()

/** Builds the garden inside `host` and starts drawing. Throws if the browser has no WebGL. */
export function createGarden(host: HTMLElement, { time, calm, label }: GardenOptions): Garden {
  const canvas = document.createElement('canvas')
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', label)
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false // redrawn only when the light changes
  renderer.info.autoReset = false // one frame is several render calls; count them together
  host.append(canvas)

  /* The scene. These share one random sequence, so their order decides where everything stands. */
  const stage = new Stage(createUniforms(calm)), shared = random(7)
  const lights = buildLights(stage)
  const clearings = PLANTS.flatMap(({ model }) => (model.form === 'clump' || model.form === 'rosette' ? [model.at] : []))
  buildGround(stage)
  const grass = buildGrass(stage, shared, clearings)
  buildWildflowers(stage, shared, clearings)
  for (const { model } of PLANTS) if (model.form === 'tree') buildPlant(stage, model, shared)
  buildAltar(stage, shared)
  for (const { model } of PLANTS) if (model.form !== 'tree') buildPlant(stage, model, shared)
  buildLamps(stage)
  const particles = buildParticles(stage)
  buildSky(stage)
  const water = buildWater(stage)

  const rig = new CameraRig(calm)
  const post = createComposer(renderer, stage, rig.camera)
  const quality = new QualityController()
  const uniforms = stage.uniforms
  let shaftsOn = true

  /* Events */
  const listeners: { [K in keyof GardenEvents]?: Set<(value: GardenEvents[K]) => void> } = {}
  const emit = <K extends keyof GardenEvents>(event: K, value: GardenEvents[K]) => listeners[event]?.forEach(f => f(value))

  /* Size and quality */
  let width = 0, height = 0
  function fit() {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    const tier = TIERS[quality.tier], pixelRatio = Math.min(devicePixelRatio, tier.pixelRatio)
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(width, height, false)
    post.setSize(width, height, pixelRatio)
    rig.setSize(width, height)
    grass.setDensity(tier.grass)
    water.setSize(Math.round(tier.mirror * Math.min(1.6, width / height)), tier.mirror)
    particles.setPixelScale((height * pixelRatio) / 900)
  }
  const resize = new ResizeObserver(() => {
    if (host.clientWidth !== width || host.clientHeight !== height) fit()
  })
  resize.observe(host)

  const effects: Record<Effect, (on: boolean) => void> = {
    bloom: on => void (post.bloom.enabled = on),
    shafts: on => void (shaftsOn = on),
    reflections: on => water.setReflections(on),
    shadows: on => {
      lights.sun.castShadow = on
      renderer.shadowMap.needsUpdate = true
    },
    leafGlow: on => void (uniforms.uBack.value = on ? 1 : 0),
    mist: on => void (uniforms.uFog.value = on ? 1 : 0),
    wind: on => void (uniforms.uWind.value = on ? 1 : 0),
  }

  /* The frame loop */
  let request = 0, last = performance.now(), statsAt = 0, ready = false
  function frame(now: number) {
    request = requestAnimationFrame(frame)
    const { draw, tierChanged } = quality.frame(now)
    if (!draw) return
    if (tierChanged) fit()
    const dt = Math.min((now - last) / 1000, 0.05) // after a pause, continue instead of jumping ahead
    last = now
    uniforms.uTime.value += dt
    rig.update(dt)
    const sun = rig.sunOnScreen(uniforms.uSun.value)
    post.shafts.setSun(sun.x, sun.y, sun.visible, shaftsOn ? 1 - uniforms.uNight.value * 0.7 : 0)
    renderer.info.reset()
    post.render(dt)
    if (listeners.stats?.size && now - statsAt > 500) {
      statsAt = now
      const { calls, triangles } = renderer.info.render
      emit('stats', { fps: 1000 / quality.frameMs, drawCalls: calls, triangles })
    }
    if (!ready) {
      ready = true
      emit('ready', undefined)
    }
  }

  const abort = new AbortController()
  connectInput(canvas, rig, abort.signal)
  applyTime(time, stage, lights, renderer)
  fit()
  last = performance.now()
  request = requestAnimationFrame(frame)

  return {
    flyTo(plant: PlantId | null) {
      if (plant !== null && !isPlantId(plant)) return
      rig.flyTo(plant && plantById(plant).view)
      emit('plant', plant)
    },
    setTime(value) {
      emit('time', { value, label: applyTime(value, stage, lights, renderer) })
    },
    setEffect(effect, on) {
      effects[effect](on)
      emit('effect', { effect, on })
    },
    setQuality(mode) {
      quality.setQuality(mode)
      fit()
      emit('quality', mode)
    },
    setFrameRate(rate) {
      quality.setFrameRate(rate)
      emit('frameRate', rate)
    },
    on(event, listener) {
      const set = ((listeners[event] as Set<typeof listener> | undefined) ??= new Set() as never)
      set.add(listener)
      return () => void set.delete(listener)
    },
    dispose() {
      cancelAnimationFrame(request)
      abort.abort()
      resize.disconnect()
      const materials = new Set<Material>()
      stage.scene.traverse(object => {
        const { geometry, material } = object as Partial<Mesh>
        geometry?.dispose()
        for (const m of [material ?? []].flat()) materials.add(m)
        if ('dispose' in object) (object.dispose as () => void)()
      })
      for (const material of materials) {
        ;(material as Material & { map?: Texture | null }).map?.dispose()
        material.dispose()
      }
      post.dispose()
      renderer.dispose()
      renderer.forceContextLoss() // browsers allow only a few live WebGL contexts
      canvas.remove()
    },
    memory: () => ({ geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
  }
}
