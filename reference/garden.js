// Aushadhi garden. Everything you see is generated here: no models, no image files.
//   1 shared uniforms + shader helpers   2 geometry helpers   3 the garden
//   4 sky + water                        5 post-processing    6 camera + UI
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const $ = id => document.getElementById(id)
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const C = c => new THREE.Color(c)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
function random(seed) {
  const f = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  f.in = (a, b) => a + (b - a) * f(); return f
}

/* ---------- 1. Shared uniforms and shader helpers ---------- */
const U = {
  uTime: { value: 0 }, uWind: { value: calm ? 0 : 1 }, uSun: { value: V(0, 1, 0) }, uSunC: { value: C('#fff') },
  uHaze: { value: C('#fff') }, uFog: { value: 1 }, uNight: { value: 0 }, uZen: { value: C('#fff') }, uHor: { value: C('#fff') }, uBack: { value: 1 },
}
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`
// Fog that settles in low ground and glows when you look toward the sun.
Object.assign(THREE.ShaderChunk, {
  fog_pars_vertex: `#ifdef USE_FOG\nvarying vec3 vWP;\n#endif`,
  fog_vertex: `#ifdef USE_FOG\nvWP=cameraPosition+transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif`,
  fog_pars_fragment: `#ifdef USE_FOG\nvarying vec3 vWP;uniform vec3 fogColor;uniform float fogDensity;uniform vec3 uHaze;uniform float uFog;\n#endif\nuniform vec3 uSun;uniform float uTime,uBack,uNight;${NOISE}`,
  fog_fragment: `#ifdef USE_FOG
    vec3 fr=vWP-cameraPosition;float fd=length(fr);fr/=fd;
    float low=exp(-max(vWP.y,0.)*.42)*1.3+.35;
    float ff=(1.-exp(-fd*fogDensity*low))*uFog;
    gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,uHaze,pow(max(dot(fr,uSun),0.),5.)),ff);
  #endif`,
})
// Extends a built-in material. The hooks replace nothing three.js needs, so shadows and lights still work.
let keyN = 0
function grow(mat, h = {}) {
  const key = 'g' + keyN++
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U)
    const at = (src, tag, code) => code ? src.replace(`#include <${tag}>`, `#include <${tag}>\n${code}`) : src
    let v = s.vertexShader, f = s.fragmentShader
    v = v.replace('#include <common>', `#include <common>\nuniform float uTime,uWind;uniform vec3 uSun;${NOISE}${h.vp || ''}`)
    v = at(v, 'defaultnormal_vertex', h.normal); v = at(v, 'begin_vertex', h.vert)
    f = f.replace('#include <common>', `#include <common>\n${h.fp || ''}`)
    f = at(f, 'color_fragment', h.color); f = at(f, 'normal_fragment_begin', h.fnormal)
    // Backlight: thin leaves glow when the sun is behind them. It scales direct light, so shadows still cut it.
    if (h.thin) f = at(f, 'lights_fragment_end', `reflectedLight.directDiffuse*=1.+uBack*${h.thin.toFixed(1)}*pow(max(dot(-normalize(vViewPosition),normalize((viewMatrix*vec4(uSun,0.)).xyz)),0.),3.);`)
    s.vertexShader = v; s.fragmentShader = f
  }
  mat.customProgramCacheKey = () => key
  return mat
}

/* ---------- 2. Geometry helpers ---------- */
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const wave = (x, z) => Math.sin(x * .13 + 1.3) * Math.cos(z * .11) + .5 * Math.sin(x * .29 + z * .21)
const POND = 8.6, TUR = V(-5.8, 0, 10.4), ALO = V(5.6, 0, 10.2)
function ground(x, z) { const r = Math.hypot(x, z); return -1.1 + 1.38 * smooth(POND - 1.1, POND + .9, r) + (wave(x, z) * .55 + .5) * smooth(11, 30, r) * 1.5 }

// Sweeps a ring along points: trunks, stems, lamp posts.
function tube(pts, radii, sides = 7) {
  const P = [], N = [], I = [], uv = [], q = new THREE.Quaternion(), up = V(0, 1, 0), d = V(0, 0, 0), p = V(0, 0, 0)
  pts.forEach((c, i) => {
    d.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(); q.setFromUnitVectors(up, d)
    for (let k = 0; k <= sides; k++) { const a = k / sides * 6.2832; p.set(Math.cos(a), 0, Math.sin(a)).applyQuaternion(q); N.push(p.x, p.y, p.z); P.push(c.x + p.x * radii[i], c.y + p.y * radii[i], c.z + p.z * radii[i]); uv.push(k / sides, i / pts.length) }
  })
  const w = sides + 1
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) { const a = i * w + k; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1) }
  return geo(P, I, N, uv)
}
function geo(P, I, N, uv) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I)
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else g.computeVertexNormals(); return g
}
// A bent blade: width profile along its length, folded at the midrib, drooping toward the tip.
function blade(len, wid, { droop = .3, fold = .15, prof = t => Math.sin(Math.PI * Math.pow(t, .75)), rows = 8, cols = 4, thick = 0 } = {}) {
  const P = [], uv = [], I = []
  for (let i = 0; i <= rows; i++) { const t = i / rows, w = Math.max(prof(t), .004) * wid / 2, a = droop * t
    for (let k = 0; k <= cols; k++) { const s = k / cols * 2 - 1; P.push(s * w, len * t * Math.cos(a) + 0, len * t * Math.sin(a) - fold * wid * (1 - Math.abs(s)) * prof(t) - thick * (1 - s * s) * (1 - t)); uv.push(k / cols, t) } }
  const w = cols + 1
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const a = i * w + k; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) }
  return geo(P, I, null, uv)
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1), UP = V(0, 1, 0)
const place = (p, q, s) => M4.compose(p, q, S.setScalar(s))
function instances(g, m, list, { cast = false, receive = true, layer = 0 } = {}) {
  const me = new THREE.InstancedMesh(g, m, list.length)
  list.forEach((o, i) => { me.setMatrixAt(i, o.m); if (o.c) me.setColorAt(i, o.c) })
  me.castShadow = cast; me.receiveShadow = receive; me.layers.set(layer); me.frustumCulled = false; scene.add(me); return me
}
function mesh(g, m, x = 0, y = 0, z = 0, cast = true) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o }
function paint(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }

/* ---------- 3. The garden ---------- */
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#ffffff', .02)
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' })
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false
const camera = new THREE.PerspectiveCamera(40, 1, .1, 400); camera.layers.enable(1)   // layer 1 = skipped by the water's mirror pass

const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 130 }); scene.add(sun, sun.target)
const hemi = new THREE.HemisphereLight('#fff', '#555', 1); scene.add(hemi)
const lamp = new THREE.PointLight('#ff9a3c', 0, 14, 1.6); lamp.position.set(0, 1.5, 2.6); scene.add(lamp)

const r = random(7)
const stone = tint => grow(new THREE.MeshLambertMaterial({ color: tint }), { color: `
  float sn=fbm(vWP.xz*2.3+vWP.y*3.1),fine=vn(vWP.xy*38.+vWP.z*31.);
  diffuseColor.rgb*=.66+.5*sn+.14*fine;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.17,.06),smoothstep(.5,.72,fbm(vWP.xz*1.4+9.))*smoothstep(.75,.0,vWP.y)*.7);
  diffuseColor.rgb*=mix(.5,1.,smoothstep(-.04,.1,vWP.y));` })

{ // Ground
  const g = new THREE.PlaneGeometry(200, 200, 220, 220).rotateX(-Math.PI / 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i))); g.computeVertexNormals()
  const o = mesh(g, grow(new THREE.MeshLambertMaterial({ color: '#4c6126' }), { color: `
    float gr=length(vWP.xz),n=fbm(vWP.xz*.35);
    diffuseColor.rgb*=.55+.75*n;
    diffuseColor.rgb=mix(vec3(.10,.065,.035),diffuseColor.rgb,smoothstep(8.6,10.2,gr+n*1.2));` }), 0, 0, 0, false); o.layers.set(0)
}

// Grass: one blade, tens of thousands of copies, all bent on the GPU.
let grass; const GRASS = 72000
{
  const n = 4, P = [], I = []
  for (let i = 0; i <= n; i++) { const t = i / n, w = .5 * (1 - t * t); P.push(-w, t, 0, w, t, 0) }
  for (let i = 0; i < n; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 == 1 ? 1 : 0), 3)); g.setIndex(I)
  const A = new Float32Array(GRASS * 3), B = new Float32Array(GRASS * 4)
  for (let i = 0; i < GRASS; i++) {
    let x, z, d; do { d = 9.1 + Math.pow(r(), 1.45) * 33; const a = r() * 6.2832; x = Math.cos(a) * d; z = Math.sin(a) * d } while (Math.abs(x + Math.sin(z * .3) * .35) < 1.15 && z > 0)
    A.set([x, ground(x, z) - .03, z], i * 3)
    const patch = .5 + .5 * Math.sin(x * .5 + Math.sin(z * .4) * 2)
    B.set([r() * 6.2832, (.26 + .34 * r() + patch * .22) * (.55 + .45 * smooth(9, 11.5, d)) * (1 + d * .012) * (.22 + .78 * smooth(1.1, 2.6, Math.min(Math.hypot(x - TUR.x, z - TUR.z), Math.hypot(x - ALO.x, z - ALO.z)))), r.in(.1, .7), r() * .6 + patch * .4], i * 4)
  }
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(A, 3)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = GRASS
  grass = new THREE.Mesh(g, grow(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    vp: 'attribute vec3 aP;attribute vec4 aD;varying vec3 vG;',
    normal: 'transformedNormal=normalize((viewMatrix*vec4(normalize(vec3(0.,1.,0.)+uSun*.7),0.)).xyz);',
    vert: `float t=position.y,far=length(aP-cameraPosition);
      vec2 dir=vec2(cos(aD.x),sin(aD.x));
      float gust=vn(aP.xz*.16-vec2(uTime*.55,uTime*.3)),flut=sin(uTime*2.4+aD.x*9.+aP.x)*.09;
      vec2 bend=dir*aD.z*.55+vec2(.8,.35)*(gust*1.05-.25+flut)*uWind;
      vec3 q=vec3(dir.y,0.,-dir.x)*position.x*(.02+far*.0011);
      q.xz+=bend*t*t*aD.y; q.y+=t*aD.y*(1.-.28*dot(bend,bend)*t);
      transformed=aP+q; vG=vec3(t,aD.w,gust);`,
    fp: 'varying vec3 vG;', fnormal: 'normal=normalize(vNormal);', thin: 2.4,
    color: `diffuseColor.rgb=mix(vec3(.018,.045,.01),mix(vec3(.085,.21,.035),vec3(.26,.31,.07),vG.y*vG.y),vG.x*.85+.1);diffuseColor.rgb*=.8+.45*vG.z*vG.x;`,
  }))
  grass.frustumCulled = false; grass.receiveShadow = true; grass.layers.set(1); scene.add(grass)
}
{ // Wildflowers
  const cols = ['#ff9a1f', '#ffc93c', '#fff3dc', '#d98be0', '#ff6a3d'].map(C), list = []
  for (let i = 0; i < 1500; i++) { const c = r() * 6.28, d = 10 + Math.pow(r(), 1.3) * 20, x = Math.cos(c) * d, z = Math.sin(c) * d, k = Math.floor((Math.sin(x * .33) + Math.cos(z * .37) + 2) * 1.24)
    if (Math.abs(x) < 1.6 && z > 0 || Math.hypot(x - ALO.x, z - ALO.z) < 2 || Math.hypot(x - TUR.x, z - TUR.z) < 2) continue
    list.push({ m: place(V(x, ground(x, z) + r.in(.38, .74), z), Q.setFromEuler(new THREE.Euler(r.in(-.5, .5), r() * 6, r.in(-.5, .5))), r.in(.7, 1.4)).clone(), c: cols[Math.min(k, 4)] }) }
  const pet = []; for (let k = 0; k < 7; k++) pet.push(blade(.062, .042, { droop: -.5, rows: 2, cols: 2 }).rotateX(1.25).rotateY(k * .8976))
  instances(mergeGeometries(pet), grow(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { thin: 1.5, vert: 'transformed.xz+=vec2(sin(uTime*1.7+instanceMatrix[3].x*2.),cos(uTime*1.3+instanceMatrix[3].z))*.035*uWind;' }), list, { layer: 1 })
}

// Trees: recursive limbs for wood, then leaf sprays gathered at the twig ends.
const spray = paint(512, (c, s) => {
  const q = random(3)
  for (let f = 0; f < 6; f++) { c.save(); c.translate(s / 2, s * .97); c.rotate((f - 2.5) * .33 + q.in(-.06, .06)); const L = s * q.in(.72, .9)
    c.strokeStyle = '#6d7a36'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -L); c.stroke()
    for (let i = 1; i < 9; i++) for (const e of [-1, 1]) { c.save(); c.translate(0, -L * i / 8.3); c.rotate(e * (1.05 - i * .05)); const l = s * .165 * (1 - Math.abs(i - 4) * .07); c.fillStyle = `hsl(${q.in(74, 98)} ${q.in(48, 64)}% ${q.in(29, 45)}%)`
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * .24, -l * .45, l * .05, -l); c.quadraticCurveTo(-l * .22, -l * .5, 0, 0); c.fill(); c.restore() } c.restore() }
})
const bark = grow(new THREE.MeshLambertMaterial({ color: '#6b523b' }), { color: `float bk=vn(vec2(atan(vWP.z,vWP.x)*60.+vWP.x*9.,vWP.y*2.2+vWP.z*7.));diffuseColor.rgb*=.45+.85*bk;` })
const leafMat = (map, thin = 2.4) => grow(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: .35, alphaToCoverage: true }), {
  vp: 'attribute vec3 aN;attribute float aO;varying float vO;', fp: 'varying float vO;', thin,
  normal: 'transformedNormal=normalize((viewMatrix*vec4(normalize(aN+uSun*.35),0.)).xyz);', fnormal: 'normal=normalize(vNormal);',
  vert: 'vec3 ip=instanceMatrix[3].xyz;vO=aO;transformed.xz+=vec2(sin(uTime*1.5+ip.x*1.7+ip.y),cos(uTime*1.2+ip.z*1.9))*(.02+.09*vn(ip.xz*.2-uTime*.5))*position.y*uWind;',
  color: 'diffuseColor.rgb*=vO;' })
const sprayMat = leafMat(spray)
function tree(seed, H) {
  const q = random(seed), wood = [], tips = []
  ;(function limb(p, d, len, rad, depth) {
    const pts = [p.clone()], rr = [rad * (depth ? 1 : 1.5)], n = 5
    for (let i = 1; i <= n; i++) { d.add(V(q.in(-.17, .17), .05 + depth * .015, q.in(-.17, .17))).normalize(); p = p.clone().addScaledVector(d, len / n); pts.push(p); rr.push(rad * (1 - .42 * i / n)); if (depth >= 2) tips.push(p) }
    wood.push(tube(pts, rr, depth ? 5 : 9)); if (depth == 4) return
    const kids = depth ? 3 : 4, off = q() * 6
    for (let k = 0; k < kids; k++) { const a = off + k * 6.283 / kids + q.in(-.3, .3), s = depth ? .72 : .85, nd = d.clone().multiplyScalar(.95).add(V(Math.cos(a) * s, q.in(-.05, .3), Math.sin(a) * s)).normalize(); limb(p, nd, len * q.in(.64, .8), rad * .56, depth + 1) }
  })(V(0, -.3, 0), V(q.in(-.1, .1), 1, q.in(-.1, .1)), H * .36, H * .043, 0)
  const mid = tips.reduce((a, b) => a.add(b), V(0, 0, 0)).divideScalar(tips.length), R = Math.max(...tips.map(t => t.distanceTo(mid)))
  return { wood: mergeGeometries(wood), tips, mid, R }
}
{
  const kinds = [tree(11, 7.4), tree(24, 8.2), tree(35, 6.6)]
  const spots = [[-12.6, -5.4, 0, 1], [13.6, -8.5, 1, 1], [-19, -15, 2, 1.25], [21.5, -17, 0, 1.2], [-25, 1, 1, 1.1], [25, 2, 2, 1.2], [-3.5, -33, 2, 1.1], [-9, -29, 0, 1.3], [-20, 15, 2, 1], [20, 17, 1, 1], [34, -26, 1, 1.4], [-34, -22, 1, 1.4]]
  const card = blade(1.25, 1.35, { droop: .5, fold: .1, rows: 3, cols: 2, prof: () => 1 })
  kinds.forEach((K, k) => {
    const mine = spots.filter(s => s[2] == k), wood = [], leaf = [], N = [], O = []
    for (const [x, z, , s] of mine) {
      const T = new THREE.Matrix4().compose(V(x, ground(x, z), z), Q.setFromAxisAngle(UP, r() * 6), V(s, s, s)); wood.push({ m: T })
      for (const t of K.tips) for (let j = 0; j < 3; j++) { if (r() < .2) continue
        const o = t.clone().add(V(r.in(-.45, .45), r.in(-.3, .4), r.in(-.45, .45))), out = o.clone().sub(K.mid), e = out.length() / K.R; out.normalize()
        const dir = out.clone().add(V(r.in(-.8, .8), r.in(-.7, .35), r.in(-.8, .8))).normalize()
        leaf.push({ m: T.clone().multiply(place(o, Q.setFromUnitVectors(UP, dir), r.in(.8, 1.35))), c: C('#fff').offsetHSL(0, 0, 0).multiplyScalar(r.in(.8, 1.15)) })
        const n = out.clone().add(V(0, .45, 0)).normalize(); N.push(n.x, n.y, n.z); O.push(.42 + .85 * Math.min(1, e * e + Math.max(0, out.y) * .25)) }
    }
    instances(K.wood, bark, wood, { cast: true })
    const g = card.clone(); g.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array(N), 3)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(O), 1))
    instances(g, sprayMat, leaf, { cast: true })
  })
}

// The tulsi altar, on its island.
const pale = stone('#c9b08c'), terracotta = stone('#b5623a'), dark = stone('#8b7a63')
{
  const oct = (a, b, h, y, m) => mesh(new THREE.CylinderGeometry(a, b, h, 8, 1).rotateY(Math.PI / 8), m, 0, y, 0)
  oct(3.3, 3.4, 1.4, -.52, dark); oct(2.55, 2.62, .24, .3, pale); oct(1.85, 1.92, .24, .54, pale)
  const box = (w, h, y, m) => mesh(new THREE.BoxGeometry(w, h, w), m, 0, y, 0)
  box(1.34, .16, .74, pale); box(1.02, .98, 1.3, terracotta); box(1.22, .12, 1.84, pale); box(1.36, .1, 1.95, pale); box(1.1, .2, 2.08, terracotta)
  for (let k = 0; k < 4; k++) { // Arched niches, each with its own lamp glow
    const a = k * Math.PI / 2, s = new THREE.Shape(); s.moveTo(-.24, 0); s.lineTo(.24, 0); s.lineTo(.24, .4); s.quadraticCurveTo(.22, .62, 0, .74); s.quadraticCurveTo(-.22, .62, -.24, .4)
    const rim = new THREE.ExtrudeGeometry(new THREE.Shape(s.getPoints().map(p => p.clone().multiplyScalar(1.22).add(new THREE.Vector2(0, -.03)))), { depth: .05, bevelEnabled: false }), fr = mesh(rim, pale, Math.sin(a) * .5, .94, Math.cos(a) * .5); fr.rotation.y = a
    const ni = mesh(new THREE.ShapeGeometry(s), niche(), Math.sin(a) * .556, .94, Math.cos(a) * .556, false); ni.rotation.y = a }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; mesh(new THREE.ConeGeometry(.1, .28, 10), pale, Math.sin(a) * .88, 2.12, Math.cos(a) * .88); mesh(new THREE.SphereGeometry(.09, 12, 8), pale, Math.sin(a) * .88, 2.03, Math.cos(a) * .88) }
  mesh(new THREE.CylinderGeometry(.44, .44, .06, 24), grow(new THREE.MeshLambertMaterial({ color: '#2a1a10' })), 0, 2.18, 0)
  // Marigold garlands
  const L = []; for (let k = 0; k < 4; k++) for (let i = 0; i <= 26; i++) { const t = i / 26 * 2 - 1, a = k * Math.PI / 2, p = V(t * .68, 1.86 - .3 * (1 - t * t), .7).applyAxisAngle(UP, a)
    L.push({ m: place(p, Q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, 0)), r.in(.85, 1.15)).clone(), c: C(i % 5 > 2 ? '#ffc21a' : '#ff7a0f') }) }
  instances(new THREE.IcosahedronGeometry(.05, 1), grow(new THREE.MeshLambertMaterial({ emissive: '#5a2000', emissiveIntensity: .35 })), L, { cast: true })
  // Stepping slabs from the south bank, then a path through the grass
  for (let i = 0; i < 5; i++) { const o = mesh(new THREE.CylinderGeometry(.62, .66, .5, 9), pale, Math.sin(i * 2.1) * .13, -.12, 4.15 + i * 1.12); o.scale.set(1.1, 1, .78); o.rotation.y = i }
  for (let i = 0; i < 15; i++) { const z = 9.9 + i * 1.12, x = -Math.sin(z * .3) * .35, o = mesh(new THREE.CylinderGeometry(.6, .62, .1, 8), dark, x, ground(x, z) + .02, z, false); o.scale.set(r.in(1, 1.3), 1, r.in(.72, .84)); o.rotation.y = i * 1.7 }
}
function niche() { return new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform float uTime,uNight;void main(){float d=length((p-vec2(0.,.13))*vec2(1.3,1.));float f=.88+.12*sin(uTime*9.)*sin(uTime*5.3);gl_FragColor=vec4(vec3(.03,.012,.006)+vec3(1.,.42,.1)*exp(-d*6.)*f*(1.1+uNight*2.2),1.);}` }) }

{ // Tulsi: woody stems, paired toothed leaves, purple flower spikes
  const map = paint(256, (c, s) => { c.translate(s / 2, s); const g = c.createLinearGradient(0, 0, 0, -s); g.addColorStop(0, '#4d6b2c'); g.addColorStop(1, '#7c9c43'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0)
    for (const e of [1, -1]) for (let i = 0; i <= 18; i++) { const t = (e > 0 ? i : 18 - i) / 18, w = Math.sin(Math.PI * Math.pow(t, .72)) * s * .4 * (i % 2 ? 1 : .94); c.lineTo(e * w, -t * s * .98) } c.fill()
    c.strokeStyle = '#b7c787'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s * .94); c.stroke(); c.lineWidth = 2; for (let i = 1; i < 7; i++) for (const e of [-1, 1]) { c.beginPath(); c.moveTo(0, -i * s * .12); c.quadraticCurveTo(e * s * .16, -i * s * .13 - s * .03, e * s * .3, -i * s * .125 - s * .13); c.stroke() } })
  const q = random(5), stems = [], L = [], N = [], O = [], F = [], base = V(0, 2.2, 0)
  for (let k = 0; k < 46; k++) {
    const a = k * 2.399, lean = .1 + 1.0 * Math.sqrt(k / 46), H = q.in(1.05, 1.4) * (1 - lean * .5), pts = [], n = 9
    for (let i = 0; i <= n; i++) { const t = i / n, w = lean * Math.pow(t, .85) * .95; pts.push(V(Math.cos(a) * w + q.in(-.012, .012), 2.18 + t * H, Math.sin(a) * w + q.in(-.012, .012))) }
    stems.push(tube(pts, pts.map((_, i) => .014 * (1 - i / n * .7)), 5))
    for (let i = 1; i <= n; i++) for (let e = 0; e < 4; e++) { const p = pts[i].clone().lerp(pts[i - 1], e > 1 ? .5 : 0), b = a + (i + (e > 1 ? .5 : 0)) * 1.571 + (e % 2) * Math.PI, d = V(Math.cos(b), q.in(.05, .6), Math.sin(b)).normalize(), nn = p.clone().sub(V(0, 2.55, 0)).normalize()
      L.push({ m: place(p, Q.setFromUnitVectors(UP, d), q.in(.7, 1.15)).clone(), c: C('#fff').multiplyScalar(q.in(.78, 1.2)) }); N.push(nn.x, nn.y + .3, nn.z); O.push(.4 + .8 * Math.min(1, p.distanceTo(base) / 1.15)) }
    const tip = pts[n], d = pts[n].clone().sub(pts[n - 1]).normalize()
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const b = j * 1.571 + i * .8, h = i * .032; F.push({ m: place(tip.clone().addScaledVector(d, h).add(V(Math.cos(b) * .02, 0, Math.sin(b) * .02)), Q.setFromUnitVectors(UP, V(Math.cos(b), .4, Math.sin(b)).normalize()), 1.1 - i * .07).clone(), c: C(i % 3 ? '#9a5fb4' : '#cfa3dd') }) }
  }
  mesh(mergeGeometries(stems), grow(new THREE.MeshLambertMaterial({ color: '#5d4a3a' })))
  const g = blade(.2, .15, { droop: .7, fold: .12, rows: 4, cols: 2, prof: () => 1 }); g.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array(N), 3)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(O), 1))
  instances(g, leafMat(map, 2), L, { cast: true })
  instances(new THREE.ConeGeometry(.014, .04, 5).translate(0, .02, 0), grow(new THREE.MeshLambertMaterial({ emissive: '#2c1038', emissiveIntensity: .4 })), F)
}
{ // Lotus pond
  const n = 44, P = [0, 0, 0], I = [], uv = [.5, .5]; for (let i = 0; i <= n; i++) { const a = .14 + i / n * (6.2832 - .28); for (const [d, y] of [[.6, .015], [1, .05 + .03 * Math.sin(a * 5)]]) { P.push(Math.cos(a) * d, y, Math.sin(a) * d); uv.push(d, a) } }
  for (let i = 0; i < n; i++) { const a = 1 + i * 2; I.push(0, a + 2, a, a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  const pads = [], blooms = [], q = random(12), spots = []
  let g = 0; while (spots.length < 96 && g++ < 4000) { const a = q() * 6.28, d = q.in(4, 8), s = q.in(.26, .62), x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.sin(a * 2.5 + 1) < -.15 || Math.abs(x) < 1.3 && z > 0 || spots.some(o => Math.hypot(o[0] - x, o[1] - z) < (o[2] + s) * .9)) continue; spots.push([x, z, s]) }
  spots.forEach(([x, z, s], i) => { pads.push({ m: place(V(x, .03 + q() * .015, z), Q.setFromAxisAngle(UP, q() * 6), s).clone(), c: C('#5c8a3c').offsetHSL(q.in(-.03, .03), q.in(-.1, .05), q.in(-.07, .05)) }); if (i % 6 == 0) blooms.push([x + s * .5, z, q.in(.8, 1.15)]) })
  const padGeo = geo(P, I, null, uv)
  instances(padGeo, grow(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { vp: 'varying vec2 vPd;', fp: 'varying vec2 vPd;', vert: 'vPd=position.xz;transformed.y+=sin(uTime*.9+instanceMatrix[3].x*2.)*.02;', fnormal: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);', color: `float pr=length(vPd),pa=atan(vPd.y,vPd.x);diffuseColor.rgb*=.72+.4*pr;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.55,.2),(1.-smoothstep(.0,.1,abs(sin(pa*8.))*pr))*.45);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.12,.06),smoothstep(.93,1.,pr)*.6);` }), pads)
  const petal = blade(.42, .22, { droop: -.75, fold: -.25, rows: 7, cols: 4, prof: t => Math.pow(Math.sin(Math.PI * Math.min(1, .12 + t * .88)), .8) }), pet = [], core = [], sta = []
  blooms.unshift([-3.75, 4.6, 1.5])
  for (const [x, z, s] of blooms) { core.push({ m: place(V(x, .34 * s, z), Q.identity(), s).clone() })
    for (const [k, open, sc] of [[8, 1.5, 1], [8, 1.12, .96], [7, .72, .8]]) for (let i = 0; i < k; i++) { const a = i / k * 6.2832 + open * 2, e = new THREE.Euler(open, 0, 0), qq = new THREE.Quaternion().setFromAxisAngle(UP, a).multiply(new THREE.Quaternion().setFromEuler(e)); pet.push({ m: place(V(x, .2 * s, z), qq, s * sc).clone(), c: C(open > 1.3 ? '#f7a9c4' : open > 1 ? '#fb8fb6' : '#ffb9d0') }) }
    for (let i = 0; i < 26; i++) { const a = i * 2.4; sta.push({ m: place(V(x + Math.cos(a) * .085 * s, .35 * s, z + Math.sin(a) * .085 * s), Q.setFromAxisAngle(V(Math.sin(a), 0, -Math.cos(a)), -.4), s).clone() }) } }
  instances(petal, grow(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: '#5a1530', emissiveIntensity: .25 }), { thin: 1.6, vp: 'varying float vT;', fp: 'varying float vT;', vert: 'vT=uv.y;', color: 'diffuseColor.rgb=mix(vec3(1.,.9,.82),diffuseColor.rgb,smoothstep(.05,.75,vT));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.12,.36),smoothstep(.75,1.,vT)*.55);' }), pet, { cast: true })
  instances(new THREE.CylinderGeometry(.075, .04, .1, 14), grow(new THREE.MeshLambertMaterial({ color: '#c9b23a' })), core)
  instances(new THREE.CylinderGeometry(.004, .004, .11, 4), grow(new THREE.MeshLambertMaterial({ color: '#ffc21a', emissive: '#7a4a00', emissiveIntensity: .5 })), sta)
}
{ // Turmeric: broad pleated leaves around a pale flower cone
  const q = random(8), leaf = blade(1.25, .36, { droop: .95, fold: .22, rows: 14, cols: 6 }), L = [], F = [], pos = [[0, 0], [.75, -.4], [-.75, -.35], [.2, .8], [-.95, .6], [1.1, .65]]
  for (const [dx, dz] of pos) { const x = TUR.x + dx, z = TUR.z + dz, y = ground(x, z); for (let i = 0; i < 11; i++) { const a = i * 2.4 + dx, tilt = .12 + i * .055; L.push({ m: place(V(x, y + .1 + i * .012, z), new THREE.Quaternion().setFromAxisAngle(UP, a).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), tilt)), q.in(.75, 1.12)).clone(), c: C('#7fa53a').offsetHSL(q.in(-.02, .02), 0, q.in(-.05, .06)) }) }
    for (let i = 0; i < 26; i++) { const a = i * 2.399, h = i * .015; F.push({ m: place(V(x + Math.cos(a) * .03, y + .42 + h, z + Math.sin(a) * .03), new THREE.Quaternion().setFromAxisAngle(UP, -a + Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), .95 - i * .025)), 1.1 - i * .015).clone(), c: C(i > 17 ? '#ef9dbb' : i > 9 ? '#fbe3da' : '#cfe0a0') }) } }
  instances(leaf, grow(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { thin: 2.2, vp: 'varying vec2 vL;', fp: 'varying vec2 vL;', vert: 'vL=uv;transformed.z+=sin(uTime*1.3+instanceMatrix[3].x*3.+instanceMatrix[0].x*4.)*.07*position.y*position.y*uWind;', color: `float ax=abs(vL.x-.5);diffuseColor.rgb*=.8+.24*sin((vL.y*1.-ax*.9)*130.)*smoothstep(.02,.1,ax);diffuseColor.rgb=mix(vec3(.62,.68,.3),diffuseColor.rgb,smoothstep(.012,.04,ax));diffuseColor.rgb*=.55+.6*vL.y;` }), L, { cast: true })
  instances(blade(.12, .075, { droop: .9, rows: 4, cols: 2 }), grow(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { thin: 1 }), F, { cast: true })
}
{ // Aloe: thick rosettes with toothed, pale-flecked leaves
  const q = random(9), P = [], I = [], uv = [], R = 12, K = 10
  for (let i = 0; i <= R; i++) { const t = i / R, w = .085 * Math.pow(1 - t, .7) + .001, th = .036 * (1 - t) + .001, b = .5 * t * t; for (let k = 0; k <= K; k++) { const a = k / K * 6.2832, x = Math.cos(a) * w, s = Math.sin(a); P.push(x, t * .85, -b * .34 + (s > 0 ? s * th * .25 : s * th) + x * x * 3.2); uv.push(k / K, t) } }
  for (let i = 0; i < R; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k; I.push(a, a + K + 1, a + 1, a + 1, a + K + 1, a + K + 2) }
  const leaf = geo(P, I, null, uv), L = [], T = []
  for (const [dx, dz, s] of [[0, 0, 1.25], [1.15, .5, .85], [-1.05, .65, .9], [.35, 1.35, .7], [-.5, -1.1, .8]]) { const x = ALO.x + dx, z = ALO.z + dz, y = ground(x, z)
    for (let i = 0; i < 20; i++) { const a = i * 2.399, m = place(V(x, y + .06, z), new THREE.Quaternion().setFromAxisAngle(UP, a).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 1.2 - i * .052)), s * (.72 + .28 * Math.sin(i / 20 * 3))).clone(); L.push({ m, c: C('#7fae86').offsetHSL(q.in(-.02, .02), 0, q.in(-.05, .04)) })
      for (let j = 1; j < 11; j++) for (const e of [-1, 1]) { const t = j / 12, w = .085 * Math.pow(1 - t, .7); T.push({ m: m.clone().multiply(place(V(e * w, t * .85, -.17 * t * t + w * w * 3.2), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -e * 1.2), 1)) }) } } }
  instances(leaf, grow(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 38, specular: '#445548' }), { vp: 'varying vec2 vL;', fp: 'varying vec2 vL;', vert: 'vL=uv;', color: 'vec2 ac=vL*vec2(22.,34.);float af=step(.8,h21(floor(ac)))*smoothstep(.5,.2,length(fract(ac)-.5));diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.6*vL.y),vec3(.72,.85,.66),af*.5);' }), L, { cast: true })
  instances(new THREE.ConeGeometry(.006, .026, 4), grow(new THREE.MeshLambertMaterial({ color: '#e9d9a2' })), T)
}

// Oil lamps on the steps and floating on the pond
const flames = []
{
  const clay = new THREE.LatheGeometry([[0, 0], [.07, .005], [.125, .05], [.135, .075], [.115, .07], [.06, .035], [0, .03]].map(p => new THREE.Vector2(...p)), 18), D = [], q = random(4)
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + .196; D.push(V(Math.cos(a) * 2.2, .42, Math.sin(a) * 2.2)) }
  let g = 0; while (D.length < 40 && g++ < 900) { const a = q() * 6.28, d = q.in(3.9, 7.9), p = V(Math.cos(a) * d, .02, Math.sin(a) * d); if (D.every(o => o.distanceTo(p) > .9) && !(Math.abs(p.x) < 1.1 && p.z > 0)) D.push(p) }
  instances(clay, grow(new THREE.MeshLambertMaterial({ color: '#b0532a', side: THREE.DoubleSide })), D.map(p => ({ m: place(p, Q.identity(), 1).clone() })))
  const fg = new THREE.InstancedBufferGeometry(); fg.copy(new THREE.PlaneGeometry(1, 1)); fg.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(D.flatMap(p => [p.x, p.y + .15, p.z])), 3)); fg.instanceCount = D.length
  const f = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 aP;varying vec2 p;varying float s;uniform float uTime;void main(){p=position.xy*2.;s=aP.x*7.+aP.z*3.;vec4 m=viewMatrix*vec4(aP,1.);m.xy+=position.xy*vec2(.85,.85);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec2 p;varying float s;uniform float uTime,uNight;void main(){float fl=.85+.15*sin(uTime*8.+s)*sin(uTime*5.1+s*2.);vec2 q=p;q.x+=sin(uTime*6.+s+p.y*5.)*.012*(p.y+.2);q.y+=.02;float w=.012+.075*(1.-smoothstep(-.12,.24*fl,q.y));float fl2=(1.-smoothstep(w*.25,w,abs(q.x)))*smoothstep(-.17,-.06,q.y)*(1.-smoothstep(.14*fl,.24*fl,q.y));float glow=exp(-dot(p,p)*9.)*smoothstep(1.,.5,length(p));gl_FragColor=vec4(vec3(1.,.62,.2)*fl2*(4.+uNight*3.)+vec3(1.,.38,.08)*glow*fl*(.12+uNight*.5),1.);}` })); f.frustumCulled = false; scene.add(f)
}
{ // Pollen by day, fireflies by night
  const N = 420, A = new Float32Array(N * 3), q = random(6); for (let i = 0; i < N; i++) A.set([q.in(-17, 17), q.in(.3, 4.2), q.in(-14, 18)], i * 3)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(A, 3))
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `uniform float uTime,uPx,uNight;varying float a,k;void main(){vec3 p=position;float s=p.x*3.7+p.z*5.1;k=step(.62,fract(s*7.13));p+=vec3(sin(uTime*.3+s),sin(uTime*.42+s*2.)*.5,cos(uTime*.26+s))*(.5+uNight);vec4 v=viewMatrix*vec4(p,1.);a=mix(.3,k*pow(.5+.5*sin(uTime*1.4+s*5.),3.)*2.6,uNight);gl_PointSize=uPx*mix(10.,58.,uNight)*(.6+.8*fract(s))/-v.z;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform float uNight;uniform vec3 uSunC;varying float a,k;void main(){float d=length(gl_PointCoord-.5)*2.;float g=mix(smoothstep(1.,.2,d),exp(-d*d*14.)*2.+exp(-d*4.)*.25,uNight)*smoothstep(1.,.8,d);gl_FragColor=vec4(mix(uSunC*.55,vec3(.75,1.,.25)*1.4,uNight)*a*g,1.);}` })); m.layers.set(1); m.frustumCulled = false; scene.add(m); flames.push(m)
}

/* ---------- 4. Sky and water ---------- */
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
  vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
  fragmentShader: `varying vec3 d;uniform vec3 uZen,uHor,uSun,uSunC,uHaze;uniform float uTime,uNight;${NOISE}
  void main(){vec3 v=normalize(d);float s=max(dot(v,uSun),0.),y=v.y;
    vec3 c=mix(uHor,uZen,pow(smoothstep(.02,.5,y),.62));
    c=mix(c,uHaze,pow(s,5.)*.75*(1.-uNight*.75));c+=uSunC*pow(s,90.)*.35;
    vec2 g=v.xz/(abs(y)+.05);vec2 st=floor(v.xz/(1.+abs(y))*300.);float sr=h21(st);c+=uNight*step(.984,sr)*smoothstep(.05,.3,y)*(.35+1.1*fract(sr*91.))*(.7+.3*sin(uTime*2.+sr*600.))*smoothstep(.45,.1,length(fract(v.xz/(1.+abs(y))*300.)-.5))*2.;
    c+=uSunC*smoothstep(.99935,.9997,s)*mix(5.,3.5,uNight);
    if(y>.01){vec2 p=v.xz/(y+.16);p+=vec2(uTime*.006,0.);float f=fbm(p*1.25+3.),e=fbm(p*1.25+3.+uSun.xz*.22);float k=smoothstep(.47,.78,f)*smoothstep(.01,.16,y);vec3 lit=mix(uHor*.62+uZen*.25,uHaze*1.12,clamp(.45+(f-e)*3.4+pow(s,4.)*.5,0.,1.));c=mix(c,lit,k*mix(.85,.4,uNight));}
    vec2 a=normalize(v.xz);float el=y/length(v.xz);
    for(int i=0;i<4;i++){float fi=float(i);float h=.135-.03*fi+(.10-.018*fi)*(fbm(a*(2.6+fi*1.7)+fi*7.)-.45)+ (i==3?.012*vn(a*160.):0.);
      vec3 m=mix(uHor,uZen*.28+vec3(.012,.022,.018),.16+.19*fi);m=mix(m,uHaze,pow(s,5.)*(.62-.12*fi));m=mix(m,mix(uHor,uHaze,pow(s,4.)),smoothstep(.05,-.01,el-h+.11)*.4);c=mix(c,m,smoothstep(.0018,-.0018,el-h));}
    gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky)

const water = new Reflector(new THREE.CircleGeometry(9.6, 72), { textureWidth: 1024, textureHeight: 1024, multisample: 0, clipBias: .003, shader: {
  name: 'Water', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uM: { value: 1 }, uTime: { value: 0 }, uHor: { value: null }, uZen: { value: null } },
  vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 w;void main(){vUv=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime,uM;uniform vec3 uHor,uZen;varying vec4 vUv;varying vec3 w;${NOISE}
  float H(vec2 p){float t=uTime;return vn(p*1.7+vec2(t*.25,t*.12))*.6+vn(p*4.3-vec2(t*.3,t*.4))*.25+.09*sin(length(p-vec2(-3.7,4.6))*11.-t*2.4)*exp(-length(p-vec2(-3.7,4.6))*.6);}
  void main(){vec2 e=vec2(.05,0.);float h=H(w.xz);vec2 n=vec2(h-H(w.xz+e),h-H(w.xz+e.yx))/.05;vec3 v=normalize(cameraPosition-w);vec3 N=normalize(vec3(n.x*.10,1.,n.y*.10));
    float F=.05+.95*pow(1.-max(dot(N,v),0.),4.2);vec2 uv=vUv.xy/vUv.w+n*vec2(.012,.03);vec3 R=mix(mix(uHor,uZen,.5),texture2D(tDiffuse,uv).rgb,uM);
    float edge=smoothstep(8.9,7.6,length(w.xz));vec3 deep=mix(vec3(.05,.045,.02),vec3(.008,.03,.03),edge)*(.4+uHor);gl_FragColor=vec4(mix(deep,R,clamp(F+.16,0.,1.)),1.);}` } })
water.rotation.x = -Math.PI / 2; scene.add(water)
water.material.uniforms.uTime = U.uTime; water.material.uniforms.uHor = U.uHor; water.material.uniforms.uZen = U.uZen
const mirror = water.onBeforeRender

const KEYS = [ // time of day: every colour in the scene comes from this table
  { t: 0, n: 'Dawn', zen: '#51719f', hor: '#f0b9a0', haze: '#ffc59a', sun: '#ffbf94', I: 4.2, hs: '#a9b8d8', hg: '#5a5136', H: 1.25, fog: .014, el: 9, night: 0, ex: .95 },
  { t: .3, n: 'Midday', zen: '#2c6cb8', hor: '#b8d6e6', haze: '#f3f1da', sun: '#fff1d6', I: 3.9, hs: '#a8cbea', hg: '#6d7a3e', H: 1.35, fog: .006, el: 50, night: 0, ex: .86 },
  { t: .64, n: 'Golden hour', zen: '#3f78b8', hor: '#f7c793', haze: '#ffb96a', sun: '#ffc288', I: 5.2, hs: '#a9b9dc', hg: '#5f6136', H: 1.45, fog: .0065, el: 9.5, night: 0, ex: 1.0 },
  { t: .8, n: 'Dusk', zen: '#33365f', hor: '#c26a63', haze: '#ff7d48', sun: '#ff7a48', I: 2.6, hs: '#7f78a6', hg: '#4a3840', H: 1.15, fog: .014, el: 5, night: .45, ex: 1.05 },
  { t: 1, n: 'Night', zen: '#070d20', hor: '#1d3350', haze: '#35557d', sun: '#9dbdf0', I: 1.5, hs: '#3f5f8f', hg: '#141f1c', H: 1.0, fog: .014, el: 27, night: 1, ex: 1.15 }]
function setTime(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++
  const a = KEYS[i], b = KEYS[i + 1], k = smooth(0, 1, (t - a.t) / (b.t - a.t)), L = p => a[p] + (b[p] - a[p]) * k, K = (o, p) => o.set(a[p]).lerp(C(b[p]), k)
  const el = L('el') * Math.PI / 180, az = .2; U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
  sun.position.copy(U.uSun.value).multiplyScalar(60); K(sun.color, 'sun'); sun.intensity = L('I'); U.uSunC.value.copy(sun.color)
  K(hemi.color, 'hs'); K(hemi.groundColor, 'hg'); hemi.intensity = L('H') * 1.5; K(U.uZen.value, 'zen'); K(U.uHor.value, 'hor'); K(U.uHaze.value, 'haze'); scene.fog.color.copy(U.uHor.value); scene.fog.density = L('fog')
  U.uNight.value = L('night'); renderer.toneMappingExposure = L('ex'); lamp.intensity = 5 + L('night') * 26
  renderer.shadowMap.needsUpdate = true; $('tl').textContent = KEYS.reduce((p, c) => Math.abs(c.t - t) < Math.abs(p.t - t) ? c : p).n
}
renderer.shadowMap.autoUpdate = false

/* ---------- 5. Post-processing ---------- */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }))
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .7, 1.05)
const shafts = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uS: { value: V(0, 0, 0) }, uK: { value: 1 }, uSunC: { value: null }, uAsp: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 uS,uSunC;uniform float uK,uAsp;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
  void main(){vec3 c=texture2D(tDiffuse,u).rgb;if(uK*uS.z>.001){vec2 st=(uS.xy-u)/28.*.9,p=u+st*h(gl_FragCoord.xy);float a=0.,w=1.;for(int i=0;i<28;i++){vec3 q=texture2D(tDiffuse,clamp(p,.001,.999)).rgb;vec2 o=(p-uS.xy)*vec2(uAsp,1.);a+=w*smoothstep(.55,1.6,dot(q,vec3(.3,.55,.15)))*exp(-dot(o,o)*9.);w*=.965;p+=st;}c+=uSunC*a/28.*uK*uS.z*1.5;}
    vec2 v=u-.5;c*=1.-dot(v,v)*.55;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.08);gl_FragColor=vec4(c,1.);}` })
shafts.uniforms.uSunC = U.uSunC; shafts.material.uniforms.uSunC = U.uSunC
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(shafts); composer.addPass(new OutputPass())

/* ---------- 6. Camera, quality and controls ---------- */
const HOME = { at: V(0, 1.75, 0), yaw: -.1, pitch: .115, dist: 17.5 }
const PLANTS = [
  { n: 'Tulsi', l: 'Ocimum tenuiflorum', at: V(0, 2.75, 0), yaw: -.42, pitch: .1, dist: 4.4, b: 'A mint-family shrub: square stems, toothed leaves in crossed pairs, and purple flower spikes.', t: 'Grown in a raised altar in many Indian courtyards. The leaves are traditionally taken as an infusion for coughs and colds.' },
  { n: 'Lotus', l: 'Nelumbo nucifera', at: V(-3.75, .35, 4.6), yaw: -.45, pitch: .28, dist: 3.4, b: 'Rooted in mud under water. Its leaves shed water because their surface is covered in microscopic waxy bumps.', t: 'Seeds, rhizome and stamens are all used in Ayurvedic preparations, and the rhizome is a common vegetable.' },
  { n: 'Turmeric', l: 'Curcuma longa', at: V(-5.8, .95, 10.4), yaw: -.5, pitch: .2, dist: 4.6, b: 'A ginger relative with broad pleated leaves. The part used is the rhizome, coloured orange by curcumin.', t: 'Dried and ground as a spice, and traditionally applied to the skin as a paste.' },
  { n: 'Aloe', l: 'Aloe vera', at: V(5.6, .7, 10.2), yaw: .45, pitch: .3, dist: 4, b: 'A succulent rosette that stores water in thick leaves edged with small teeth.', t: 'The clear inner gel is traditionally used on minor burns and dry skin.' },
  { n: 'Neem', l: 'Azadirachta indica', at: V(-12.2, 4.6, -5.4), yaw: .25, pitch: -.02, dist: 13, b: 'A hardy evergreen of dry country. Each leaf is a feather of many curved, saw-edged leaflets.', t: 'Twigs are a traditional toothbrush, and the seed oil is used as a plant pest treatment.' }]
const cam = { at: HOME.at.clone(), yaw: -.5, pitch: .3, dist: 27 }, goal = { at: HOME.at.clone(), yaw: HOME.yaw, pitch: HOME.pitch, dist: HOME.dist }
let chosen = null, touched = -9, portrait = 1, shift = 0
if (calm) Object.assign(cam, { yaw: goal.yaw, pitch: goal.pitch, dist: goal.dist })
function go(p) {
  chosen = p; const g = p || HOME; goal.at.copy(g.at); goal.yaw = g.yaw; goal.pitch = g.pitch; goal.dist = g.dist; touched = -9
  $('card').hidden = !p; $('lead').hidden = !!p; if (p) { $('cn').textContent = p.n; $('cl').textContent = p.l; $('cb').textContent = p.b; $('ct').textContent = p.t }
  document.querySelectorAll('#plants button').forEach((b, i) => b.setAttribute('aria-pressed', PLANTS[i] === p))
}
PLANTS.forEach(p => { const b = document.createElement('button'); b.textContent = p.n; b.onclick = () => go(chosen === p ? null : p); $('plants').append(b) }); $('back').onclick = () => go(null)
{
  const cv = $('view'), on = new Map(); let pinch = 0
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); on.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0 })
  cv.addEventListener('pointermove', e => { const o = on.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; on.set(e.pointerId, [e.clientX, e.clientY]); touched = clock
    if (on.size == 1) { goal.yaw -= dx * .005; goal.pitch += dy * .004 } else { const [a, b] = [...on.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) goal.dist *= pinch / d; pinch = d } limit() })
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { on.delete(e.pointerId); pinch = 0 })
  cv.addEventListener('wheel', e => { e.preventDefault(); goal.dist *= Math.exp(e.deltaY * .001); touched = clock; limit() }, { passive: false })
  cv.addEventListener('keydown', e => { const k = { ArrowLeft: [-.1, 0, 1], ArrowRight: [.1, 0, 1], ArrowUp: [0, .06, 1], ArrowDown: [0, -.06, 1], '+': [0, 0, .9], '=': [0, 0, .9], '-': [0, 0, 1.1] }[e.key]; if (!k) return; e.preventDefault(); goal.yaw += k[0]; goal.pitch += k[1]; goal.dist *= k[2]; touched = clock; limit() })
}
function limit() { goal.pitch = Math.min(1.25, Math.max(-.12, goal.pitch)); goal.dist = Math.min(27, Math.max(chosen ? 1.8 : 6, goal.dist)) }

let shaftOn = 1, mode = 'Auto', tier = 2, clock = 0
const FX = [['Bloom', v => bloom.enabled = v], ['Sun shafts', v => shaftOn = +v], ['Water reflections', v => { water.material.uniforms.uM.value = +v; water.onBeforeRender = v ? mirror : () => {} }], ['Shadows', v => { sun.castShadow = v; renderer.shadowMap.needsUpdate = true }], ['Glowing leaves', v => U.uBack.value = +v], ['Mist', v => U.uFog.value = +v], ['Wind', v => U.uWind.value = +v]]
FX.forEach(([n, f], i) => { const l = document.createElement('label'), b = document.createElement('input'); b.type = 'checkbox'; b.id = 'fx' + i; b.checked = n != 'Wind' || !calm; b.onchange = () => f(b.checked); l.append(n, b); $('tog').append(l) })
$('fxb').onclick = () => { const h = $('fx').hidden; $('fx').hidden = !h; $('fxb').setAttribute('aria-expanded', h) }
for (const m of ['Auto', 'High', 'Light']) { const b = document.createElement('button'); b.textContent = m; b.setAttribute('aria-pressed', m == mode); b.onclick = () => { mode = m; tier = m == 'Light' ? 0 : 2; slow = 0; document.querySelectorAll('#qual button').forEach(o => o.setAttribute('aria-pressed', o === b)); fit() }; $('qual').append(b) }
$('t').oninput = e => setTime(+e.target.value)
function fit() {
  const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, [.8, 1, 1.5][tier]); portrait = Math.max(1, Math.min(1.75, 1.25 / (w / h)))
  renderer.setPixelRatio(d); renderer.setSize(w, h, false); composer.setPixelRatio(d); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix()
  shafts.uniforms.uAsp.value = w / h; grass.geometry.instanceCount = GRASS * [.4, .7, 1][tier]; const m = [512, 768, 1024][tier]; water.getRenderTarget().setSize(Math.round(m * Math.min(1.6, w / h)), m)
  flames.forEach(f => f.material.uniforms.uPx.value = h * d / 900)
}
addEventListener('resize', fit)

let last = performance.now(), slow = 0, ms = 16, shown = 0; const sp = V(0, 0, 0)
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last, dt = Math.min(raw / 1000, .05); last = now; clock += dt; U.uTime.value += dt
  if (raw < 3000) ms += (Math.min(raw, 1000) - ms) * (raw > 100 ? .25 : .05)
  if (mode == 'Auto' && clock > 2.5) { slow = ms > 25 ? slow + 1 : 0; if (slow > (ms > 100 ? 8 : 70) && tier) { tier--; slow = ms > 100 ? 0 : -60; fit() } }
  const k = 1 - Math.exp(-dt * (clock < 6 && !chosen ? 1.1 : 2.4)), drift = calm || clock - touched < 4 ? 0 : Math.sin(clock * .12) * (chosen ? .12 : .16)
  cam.at.lerp(goal.at, k); cam.yaw += (goal.yaw + drift - cam.yaw) * k; cam.pitch += (goal.pitch - cam.pitch) * k; cam.dist += (goal.dist - cam.dist) * k
  const D = cam.dist * portrait, c = Math.cos(cam.pitch); camera.position.set(cam.at.x + Math.sin(cam.yaw) * c * D, cam.at.y + Math.sin(cam.pitch) * D, cam.at.z + Math.cos(cam.yaw) * c * D)
  shift += ((chosen ? 1 : 0) - shift) * k; const W = innerWidth, Hh = innerHeight; if (W > 760) camera.setViewOffset(W, Hh, -W * .13 * shift, 0, W, Hh); else camera.setViewOffset(W, Hh, 0, Hh * .2 * shift, W, Hh)
  camera.position.y = Math.max(camera.position.y, Math.max(0, ground(camera.position.x, camera.position.z)) + .55); camera.lookAt(cam.at); camera.updateMatrixWorld()
  sp.copy(U.uSun.value).multiplyScalar(200).add(camera.position).project(camera); const f = -U.uSun.value.dot(camera.getWorldDirection(V(0, 0, 0))), seen = f < 0 ? smooth(1.7, .9, Math.max(Math.abs(sp.x), Math.abs(sp.y))) : 0
  shafts.uniforms.uS.value.set(sp.x * .5 + .5, sp.y * .5 + .5, seen); shafts.uniforms.uK.value = shaftOn * (1 - U.uNight.value * .7)
  lamp.intensity *= 1; renderer.info.reset(); composer.render(dt)
  if (now - shown > 500 && !$('fx').hidden) { shown = now; const i = renderer.info.render; $('stat').textContent = `${Math.round(1000 / ms)} frames a second · ${i.calls} draw calls · ${(i.triangles / 1e6).toFixed(1)}M triangles` }
  if (!window.ready) { window.ready = 1; $('wait').classList.add('gone'); setTimeout(() => $('wait').remove(), 1300) }
}
setTime(+$('t').value); fit(); last = performance.now(); requestAnimationFrame(frame)
