import { ACESFilmicToneMapping, PCFSoftShadowMap, Vector3, WebGLRenderer, type Material, type Mesh, type Texture } from 'three'
import { isPlantId, PLANTS, type PlantId } from '../plants'
import { connectInput } from './camera/input'
import { CameraRig, poseFor } from './camera/rig'
import { QualityController, TIERS } from './core/quality'
import { random } from './core/rng'
import { createUniforms, installMist } from './core/shaders'
import { Stage } from './core/stage'
import { buildPlant } from './plants/build'
import { Plot } from './plants/plot'
import { createComposer } from './post/composer'
import type { PlantPart } from '../plants/schema'
import type { Effect, Garden, GardenEvents } from './types'
import { buildAltar } from './world/altar'
import { buildBeds } from './world/beds'
import { forest } from './world/forest'
import { buildGrass } from './world/grass'
import { buildGround } from './world/ground'
import { buildLamps } from './world/lamps'
import { buildLights } from './world/lights'
import { buildOpening } from './world/opening'
import { buildParticles } from './world/particles'
import { buildPergola } from './world/pergola'
import { buildSky } from './world/sky'
import { applyTime } from './world/timeOfDay'
import { buildWater } from './world/water'
import { buildWildflowers } from './world/wildflowers'

export type * from './types'

/** What three.js keeps for a material once its shader has been asked for. */
interface Compiled {
  currentProgram: { isReady(): boolean }
}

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
  renderer.debug.checkShaderErrors = import.meta.env.DEV // the check waits for the graphics driver, so visitors skip it
  renderer.info.autoReset = false // one frame is several render calls; count them together
  host.append(canvas)

  /* The scene that is ready at once: ground, water, altar and sky. Plants grow in afterwards. */
  const stage = new Stage(createUniforms(calm)), scatter = random(7)
  const lights = buildLights(stage)
  const clearings = PLANTS.filter(p => p.footprint > 0).map(({ at, footprint, area }) => ({ at, radius: footprint, bare: area === 'kitchen' }))
  buildGround(stage)
  const grass = buildGrass(stage, scatter, clearings)
  buildWildflowers(stage, scatter, clearings)
  buildAltar(stage, scatter)
  buildBeds(stage)
  buildPergola(stage)
  buildLamps(stage)
  const particles = buildParticles(stage)
  const opening = buildOpening(stage)
  buildSky(stage)
  const water = buildWater(stage)

  /* Plants, in the order they grow: the ones in the opening view first. */
  const plots = new Map<PlantId, Plot>(PLANTS.map(p => [p.id, new Plot(stage, p)]))
  const trees = forest(stage)
  const grown = new Set<Plot>()
  const queue = [
    ...(['tulsi', 'lotus', 'arjuna', 'bael', 'giloy', 'amla', 'sandalwood', 'neem', 'shatavari', 'pomegranate', 'hibiscus', 'turmeric', 'aloe-vera'] as const).map(id => plots.get(id)!),
    ...trees.map(t => t.plot),
    ...plots.values(),
  ].filter((plot, i, all) => all.indexOf(plot) === i)
  /** Built, but hidden until the graphics driver has compiled the shaders. */
  const waiting = new Map<Plot, Set<Material>>()
  function build(plot: Plot) {
    buildPlant(plot)
    stage.scene.add(plot.group)
  }
  function show(plot: Plot) {
    if (grown.has(plot)) return
    if (!waiting.delete(plot)) build(plot)
    plot.group.visible = true
    grown.add(plot)
    renderer.shadowMap.needsUpdate = true
    emit('growth', grown.size / queue.length)
    if (grown.size === queue.length) performance.mark('garden-grown') // read by tests/speed.mjs
  }
  /** Builds one plant per frame and shows those that are ready, so the page never freezes. */
  function grow() {
    // One at a time, so the work in each frame stays small
    const next = !waiting.size && queue.find(plot => !grown.has(plot))
    if (next) {
      build(next)
      next.group.visible = false
      // Compiling happens in the background only if the shaders are asked for before they are drawn.
      // They depend on where the picture goes, so the target must be the one used for drawing.
      renderer.setRenderTarget(post.target)
      waiting.set(next, renderer.compile(next.group, rig.camera, stage.scene))
      renderer.setRenderTarget(null)
    }
    for (const [plot, materials] of waiting)
      if ([...materials].every(m => (renderer.properties.get(m) as Compiled).currentProgram.isReady())) show(plot)
  }

  const rig = new CameraRig(calm)
  const post = createComposer(renderer, stage, rig.camera)
  const quality = new QualityController()
  const uniforms = stage.uniforms
  let shaftsOn = true
  let chosen: PlantId | null = null, lit: PlantPart | null = null, rootsOpen = false, buried: Plot | null = null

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
    if (ready && grown.size < queue.length) grow()
    const dt = Math.min((now - last) / 1000, 0.05) // after a pause, continue instead of jumping ahead
    last = now
    uniforms.uTime.value += dt
    rig.update(dt)
    for (const plot of grown) plot.updateDetail(rig.camera.position)
    if (!opening.update(dt, calm) && buried && !rootsOpen) {
      buried.showRoots(false)
      buried = null
    }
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

  const poseOf = (plot: Plot) => poseFor(plot.origin, plot.plant.view)
  function setPart(part: PlantPart | null) {
    if (chosen) plots.get(chosen)!.highlight(part)
    if (part !== lit) emit('part', (lit = part))
  }
  function setRoots(on: boolean) {
    const plot = chosen && plots.get(chosen)!
    if (on && !(plot && plot.hasRoots)) return
    if (on === rootsOpen) return
    rootsOpen = on
    if (on && plot) {
      buried?.showRoots(false)
      buried = plot
      plot.showRoots(true)
      opening.set(plot.origin)
      rig.flyTo({ at: plot.origin.clone().add(new Vector3(0, -0.3, 0)), yaw: plot.plant.view.yaw, pitch: 0.62, distance: 4.1 })
    } else {
      opening.set(null)
      if (plot) rig.flyTo(poseOf(plot))
    }
    emit('roots', on)
  }
  function flyTo(plant: PlantId | null) {
    if (plant !== null && !isPlantId(plant)) return
    if (plant === chosen && !rootsOpen) return
    setPart(null)
    setRoots(false)
    chosen = plant
    if (plant) show(plots.get(plant)!) // it may still be waiting
    rig.flyTo(plant && poseOf(plots.get(plant)!))
    emit('plant', plant)
  }

  const abort = new AbortController()
  connectInput(canvas, rig, abort.signal)
  applyTime(time, stage, lights, renderer)
  fit()
  last = performance.now()
  request = requestAnimationFrame(frame)

  return {
    flyTo,
    highlightPart(plant, part) {
      if (!isPlantId(plant)) return
      if (plant !== chosen) flyTo(plant)
      if (part !== null && !plots.get(plant)!.parts.includes(part)) return
      setPart(part)
      if (part === 'root') setRoots(true)
      else if (part) setRoots(false)
    },
    showRoots: setRoots,
    partsOf(plant) {
      show(plots.get(plant)!)
      return plots.get(plant)!.parts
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
