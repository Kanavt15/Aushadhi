import { ACESFilmicToneMapping, PCFSoftShadowMap, Vector3, WebGLRenderer, type Material, type Mesh, type Object3D, type Texture } from 'three'
import { isPlantId, PLANTS, type PlantId } from '../plants'
import { connectInput, type Hand } from './camera/input'
import { CameraRig, poseFor } from './camera/rig'
import { splitViews, type Cover, type View } from './camera/split'
import { QualityController, TIERS } from './core/quality'
import { random } from './core/rng'
import { createUniforms, installMist } from './core/shaders'
import { Stage } from './core/stage'
import { Picker } from './pick'
import { buildPlant } from './plants/build'
import { Plot } from './plants/plot'
import { createComposer } from './post/composer'
import type { PlantPart, Spot } from '../plants/schema'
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
import { buildRain } from './world/rain'
import { buildSky } from './world/sky'
import { buildSigns } from './world/signs'
import { applyTime } from './world/timeOfDay'
import { buildWater } from './world/water'
import { buildWildflowers } from './world/wildflowers'
import { girth } from './walk/floor'
import { route } from './walk/route'
import { facing, standFor, yawTo } from './walk/stands'
import { Walker } from './walk/walker'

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
  const signs = buildSigns(stage)
  const particles = buildParticles(stage), rain = buildRain(stage)
  const opening = buildOpening(stage)
  buildSky(stage)
  const water = buildWater(stage)

  /* Plants, in the order they grow: the ones in the opening view first. */
  const plots = new Map<PlantId, Plot>(PLANTS.map(p => [p.id, new Plot(stage, p)]))
  const trees = forest(stage)
  const grown = new Set<Plot>(), picker = new Picker()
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
    const id = plot.plant.id as PlantId
    if (plots.get(id) === plot) picker.add(id, plot) // the trees in the distance are not chosen
    renderer.shadowMap.needsUpdate = true
    emit('growth', grown.size / queue.length)
    if (grown.size === queue.length) performance.mark('garden-grown') // read by tests/speed.mjs
  }
  /** Shaders depend on where the picture goes, so the target must be the one used for drawing. */
  function compile(what: Object3D) {
    renderer.setRenderTarget(post.target)
    const materials = renderer.compile(what, rig.camera, stage.scene)
    renderer.setRenderTarget(null)
    return materials
  }
  /** Builds one plant per frame and shows those that are ready, so the page never freezes. */
  function grow() {
    // One at a time, so the work in each frame stays small
    const next = !waiting.size && queue.find(plot => !grown.has(plot))
    if (next) {
      build(next)
      next.group.visible = false
      // Compiling happens in the background only if the shaders are asked for before they are drawn.
      waiting.set(next, compile(next.group))
    }
    for (const [plot, materials] of waiting)
      if ([...materials].every(m => (renderer.properties.get(m) as Compiled).currentProgram.isReady())) show(plot)
  }

  const rig = new CameraRig(calm)
  /** One camera for each plant while plants are compared; otherwise only the first. */
  let rigs = [rig], views: View[] = [], compared: readonly PlantId[] = [], cover: Cover = { left: 0, bottom: 0 }
  const walker = new Walker(calm)
  let walking = false, near: PlantId | null = null, hovered: PlantId | null = null
  /** The mouse has moved here since the last look at what is under it. */
  let pointer: Spot | null = null, lookedAt = 0
  const post = createComposer(renderer, stage)
  const quality = new QualityController()
  const uniforms = stage.uniforms
  let shaftsOn = true, windOn = !calm, monsoon = false, raining = 0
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
    views = compared.length ? splitViews(width, height, compared.length, cover) : []
    rigs.forEach((r, i) => r.setSize(width, height, views[i]))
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
    wind: on => {
      windOn = on
      blow()
    },
  }
  const blow = () => void (uniforms.uWind.value = windOn ? 1 + 0.7 * raining : 0)
  const light = () => applyTime(hour, raining, stage, lights, renderer)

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
    if (raining !== +monsoon) {
      // The weather changes over about two seconds.
      raining = calm ? +monsoon : Math.min(1, Math.max(0, raining + (monsoon ? dt : -dt) / 2))
      rain.visible = raining > 0 && !calm
      light()
      blow()
    }
    for (const r of rigs) r.update(dt)
    if (walking) {
      walker.update(dt)
      if (now - lookedAt > 150) meet()
    }
    walker.apply(rig.camera, walking, dt)
    if (now - lookedAt > 150) {
      lookedAt = now
      if (pointer) hover(...pointer)
      pointer = null
    }
    signs.hide(compared.length ? compared : chosen && (!walking || rootsOpen) ? [chosen] : []) // on foot the board is what a visitor reads
    for (const plot of grown) plot.updateDetail(rigs.map(r => r.camera.position))
    if (!opening.update(dt, calm) && buried && !rootsOpen) {
      buried.showRoots(false)
      buried = null
    }
    const sun = rig.sunOnScreen(uniforms.uSun.value)
    post.shafts.setSun(sun.x, sun.y, sun.visible, shaftsOn && !views.length ? (1 - uniforms.uNight.value * 0.7) * (1 - raining) : 0)
    renderer.info.reset()
    post.render(rigs.map((r, i) => ({ camera: r.camera, left: (views[i]?.left ?? 0) / width, width: (views[i]?.width ?? width) / width })), dt)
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
  function choose(plant: PlantId | null) {
    if (plant === chosen) return
    setPart(null)
    setRoots(false)
    chosen = plant
    if (plant) show(plots.get(plant)!) // it may still be waiting
    emit('plant', plant)
  }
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
      if (walking) {
        const { x, y, z } = plot.origin, [fromX, fromZ] = walker.at
        walker.face({ yaw: yawTo(walker.at, [x, z]), pitch: Math.atan2(walker.eyes.y - y + 0.35, Math.hypot(x - fromX, z - fromZ)) })
      }
    } else {
      opening.set(null)
      if (plot) rig.flyTo(poseOf(plot))
      if (plot && walking) walker.face(facing(walker.at, chosen!))
    }
    emit('roots', on)
  }
  function flyTo(plant: PlantId | null) {
    if (plant !== null && !isPlantId(plant)) return
    if (walking && (plant === null || plant === chosen)) return plant ? setRoots(false) : choose(null)
    if (plant === chosen && !rootsOpen && !compared.length) return
    land()
    endCompare()
    choose(plant)
    setRoots(false)
    rig.flyTo(plant && poseOf(plots.get(plant)!))
  }

  /* On foot */
  /** Ends the walk where it is. The orbit camera carries on from the visitor's eyes. */
  function land() {
    if (!walking) return
    walking = false
    walker.stop()
    walker.steer(0, 0)
    held.clear()
    rig.startAt(walker.eyes, walker.yaw, walker.pitch)
    if (near) emit('near', (near = null))
    emit('walk', false)
  }
  function walk(on: boolean) {
    if (on === walking) return
    if (!on) {
      land()
      choose(null)
      rig.flyTo(null)
      return
    }
    const plant = chosen
    endCompare()
    setRoots(false)
    walking = true
    if (plant) {
      const stand = standFor(plant)
      walker.stand(stand.at, stand)
    }
    emit('walk', true)
    meet()
  }
  function walkTo(to: PlantId | Spot) {
    if (typeof to === 'string' && !isPlantId(to)) return
    if (!walking) {
      choose(null) // start from where the last walk ended
      walk(true)
    }
    const plant = typeof to === 'string' ? to : null, stand = plant && standFor(plant)
    if (plant !== chosen) choose(null)
    walker.go(route(walker.at, stand ? stand.at : (to as Spot)), stand, () => plant && choose(plant))
  }
  /** Notices the plant in front of the visitor, and lets go of the chosen one when they walk away from it. */
  function meet() {
    const gap = (id: PlantId) => Math.hypot(plots.get(id)!.origin.x - walker.at[0], plots.get(id)!.origin.z - walker.at[1]) - girth(id)
    let next: PlantId | null = null, least = 2.1
    for (const id of plots.keys()) {
      const ahead = Math.cos(yawTo(walker.at, plots.get(id)!.plant.at as Spot) - walker.yaw)
      const far = gap(id) + (1 - ahead) * 0.8 - (id === near ? 0.4 : 0) // a little loyal, so that it does not flicker
      if (far < least) [next, least] = [id, far]
    }
    if (next !== near) emit('near', (near = next))
    if (chosen && walker.moving && gap(chosen) > Math.max(3.4, Math.hypot(standFor(chosen).at[0] - plots.get(chosen)!.origin.x, standFor(chosen).at[1] - plots.get(chosen)!.origin.z) - girth(chosen) + 1.2)) choose(null)
  }

  /* Mouse, finger and keyboard */
  const point = (x: number, y: number) => [(x / width) * 2 - 1, 1 - (y / height) * 2, rig.camera] as const
  function hover(x: number, y: number) {
    const plant = compared.length ? null : picker.plant(...point(x, y))
    if (plant === hovered) return
    canvas.style.cursor = plant ? 'pointer' : ''
    emit('hover', (hovered = plant))
  }
  /** Keys that are held down on foot. */
  const held = new Set<string>()
  function stride() {
    const on = (...keys: string[]) => +keys.some(k => held.has(k))
    walker.steer(on('w', 'arrowup') - on('s', 'arrowdown'), on('d') - on('a'), held.has('shift'))
    walker.turning(on('arrowleft', 'q') - on('arrowright', 'e'))
  }
  const WALK_KEYS = new Set(['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'])
  const ORBIT_KEYS: Record<string, [yaw: number, pitch: number] | number> = {
    ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06], '+': 0.9, '=': 0.9, '-': 1.1,
  }
  // One hand turns every plant that is being compared.
  const orbit = (yaw: number, pitch: number) => rigs.forEach(r => r.orbit(yaw, pitch))
  const zoom = (by: number) => rigs.forEach(r => r.zoom(by))
  const hand: Hand = {
    drag: (x, y) => (walking ? walker.glance(x * 0.0035, -y * 0.003) : orbit(-x * 0.005, y * 0.004)),
    zoom: by => void (!walking && zoom(by)),
    hover: (x, y) => void (pointer = [x, y]),
    leave() {
      pointer = null
      if (hovered) emit('hover', (hovered = null))
    },
    tap(x, y) {
      if (compared.length) return
      const plant = picker.plant(...point(x, y)), spot = picker.spot(...point(x, y))
      if (plant) (walking ? walkTo : flyTo)(plant)
      else if (walking && spot) walkTo(spot)
    },
    key(key, down, shift) {
      if (!walking) {
        const move = down && document.activeElement === canvas && ORBIT_KEYS[key]
        if (!move) return false
        if (typeof move === 'number') zoom(move)
        else orbit(...move)
        return true
      }
      if (down && key === 'Enter' && document.activeElement === canvas && near) return choose(near), walker.face(facing(walker.at, near)), true
      const name = key.toLowerCase()
      if (!WALK_KEYS.has(name) || (!down && !held.has(name))) return false
      if (down) held.add(name)
      else held.delete(name)
      if (shift) held.add('shift')
      else held.delete('shift')
      stride()
      return true
    },
    release() {
      if (!held.size) return
      held.clear()
      stride()
    },
  }

  function endCompare() {
    if (!compared.length) return
    compared = []
    rigs = [rig]
    fit()
    emit('compare', compared)
  }
  function compare(plants: readonly PlantId[]) {
    const list = [...new Set(plants)].filter(isPlantId).slice(0, 3)
    if (list.length < 2) return
    land()
    choose(null)
    compared = list
    rigs = list.map((_, i) => rigs[i] ?? new CameraRig(true))
    rigs.slice(1).forEach(r => r.startFrom(rig))
    if (hovered) emit('hover', (hovered = null))
    fit()
    list.forEach((id, i) => {
      const plot = plots.get(id)!
      show(plot)
      rigs[i]!.flyTo(poseOf(plot))
    })
    emit('compare', list)
  }

  const abort = new AbortController()
  connectInput(canvas, hand, abort.signal)
  let hour = time
  light()
  renderer.shadowMap.needsUpdate = true
  fit()
  // Ask for every shader before the first frame, so that the driver compiles them side by side and not one after another.
  compile(stage.scene)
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
    compare,
    walk,
    walkTo,
    steer(forward, right) {
      if (walking) walker.steer(forward, right)
    },
    where() {
      if (walking) return { x: walker.at[0], z: walker.at[1], yaw: walker.yaw }
      const { position } = rig.camera, ahead = rig.camera.getWorldDirection(new Vector3())
      return { x: position.x, z: position.z, yaw: Math.atan2(-ahead.x, -ahead.z) }
    },
    setCover(next) {
      cover = next
      rig.setCover(next)
      if (compared.length) fit()
    },
    partsOf(plant) {
      show(plots.get(plant)!)
      return plots.get(plant)!.parts
    },
    setTime(value) {
      hour = value
      renderer.shadowMap.needsUpdate = true // the sun moved, so draw the shadows once more
      emit('time', { value, label: light() })
    },
    setMonsoon(on) {
      emit('monsoon', (monsoon = on))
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
