import * as T from 'three'
import atlasUrl from './assets/canopy.webp?inline'
const treeImage = new Image()
treeImage.src = atlasUrl
const canopy = new T.Texture(treeImage)
canopy.colorSpace = T.SRGBColorSpace
export const treesReady = treeImage.decode().then(() => {
  canopy.needsUpdate = true
})
import { V, Atelier, sin, cos, tau, standard, rng, surface, canvas, texture } from './art'
import { point, half } from './bridge'
const R = rng(894),
  field = Float32Array.from({ length: 16384 }, () => R() * 2 - 1)
const smooth = (a: number) => a * a * (3 - 2 * a)
export function noise(x: number, y: number) {
  let a = Math.floor(x),
    b = Math.floor(y),
    h = smooth(x - a),
    k = smooth(y - b)
  const v = (i: number, j: number) => field[(i & 127) + ((j & 127) << 7)]
  return (
    (v(a, b) * (1 - h) + v(a + 1, b) * h) * (1 - k) + (v(a, b + 1) * (1 - h) + v(a + 1, b + 1) * h) * k
  )
}
const hill = (x: number, z: number, w: number, d: number) =>
  Math.exp(-((x * x) / (w * w) + (z * z) / (d * d)))
export function ground(x: number, z: number) {
  const X = Math.abs(x)
  const h =
    noise(x * 0.045, z * 0.045) * 4.5 +
    noise(z * 0.124, x * 0.12) * 1.64 +
    noise(x * 0.31, z * 0.31) * 0.8
  const ends = hill(X - 69, z - 39, 25, 32)
  return (
    -38 +
    h * (1 - 0.98 * ends) +
    24 * hill(x, z - 28, 46, 23) +
    37.6 * ends +
    17 * hill(x, z - 74, 110, 35) +
    12 * hill(X - 82, z - 6, 23, 37) +
    13 * hill(X - 36, z + 24, 32, 33) +
    6 * hill(X - 27, z - 18, 11, 9) -
    4.3 * hill(X - 61, z - 34, 13, 14)
  )
}
const earth = (x: number, z: number) => {
  let e = ground(x, z)
  const X = Math.abs(x)
  const platform = Math.hypot(X - 84, (z - 54) * 0.83)
  if (platform < 32)
    e = T.MathUtils.lerp(
      -0.61 - 1.4 * noise(x * 0.08, z * 0.08),
      e,
      smooth(Math.max(0, (platform - 11) / 21)),
    )
  const path = Math.hypot(Math.max(0, 62 - X, X - 84), z - 41)
  if (path < 13) e = T.MathUtils.lerp(-0.48, e, smooth(Math.max(0, (path - 4) / 9)))
  for (const s of [-1, 1]) {
    const end = point(s * half),
      p = Math.hypot(x - end.x, z - end.z)
    if (p < 9) e = T.MathUtils.lerp(-0.4, e, smooth(Math.max(0, (p - 3) / 6)))
  }
  return e
}
function groveTexture() {
  const c = canvas(512),
    i = c.createImageData(512, 512)
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      let h =
        146 + noise(x / 16, y / 16) * 31 + noise(x / 7, y / 7) * 34 + noise(x / 2, y / 2) * 29 + R() * 50
      i.data.set([h, h, h, 255], (x + y * 512) * 4)
    }
  c.putImageData(i, 0, 0)
  return texture(c)
}
export function terrain(scene: T.Scene) {
  const geo = surface(
    117,
    94,
    (s, t) => {
      let x = (s - 0.5) * 232,
        z = t * 198 - 103
      return new V(x, earth(x, z), z)
    },
    16,
    14,
  )
  const forest = groveTexture()
  const base = new T.Mesh(geo, standard('#415034', 0.02, 0.93, { map: forest, side: T.DoubleSide }))
  base.receiveShadow = true
  scene.add(base)
  // overlapping irregular ridges, with cool shadows receding into the distance
  for (let j = 0; j < 6; j++) {
    let count = 262 - j * 21
    const g = surface(
      count,
      12,
      (u, v) => {
        let a = u * tau,
          d = 160 + j * 84
        let x = cos(a) * d,
          z = sin(a) * d
        let r = d + noise(x * 0.013, z * 0.013) * 28
        let y =
          -21 +
          7 * j +
          noise(x * 0.011 + 5, z * 0.011) * 19 +
          noise(x * 0.027, z * 0.027) * 9 +
          noise(x * 0.11, z * 0.11) * 1.7
        if (j < 2) y += hill(x + 102, z + 89, 62, 53) * 27 + hill(x - 136, z + 169, 70, 84) * 27
        y += 12 * noise(x * 0.008 + 6, z * 0.009) + 7.5 * noise(x * 0.035, z * 0.037)
        let slope = Math.abs(v - 0.583)
        let k = r + (v - 0.583) * 188
        y += noise(k * 0.051, a * 64) * 2.5 + noise(k * 0.12, a * 85) * 1.6 - slope * (167 + 12 * j) + 1
        return new V(cos(a) * k, y, sin(a) * k)
      },
      18 + j * 6,
      5,
    )
    const tint = new T.Color()
    const rgb: number[] = []
    for (let k = 0; k < g.attributes.position.count; k++) {
      let y = g.attributes.position.getY(k)
      tint.setRGB(1, 1, 1).multiplyScalar(0.75 + 0.47 * R() + Math.max(0, y) * 0.028)
      rgb.push(tint.r, tint.g, tint.b)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    const m = new T.Mesh(
      g,
      new T.MeshLambertMaterial({
        color: ['#365a30', '#284e37', '#264b4a', '#283a52', '#303f56', '#3f5165'][j],
        side: T.DoubleSide,
        vertexColors: true,
        map: forest,
      }),
    )
    scene.add(m)
  }
  // A bank of clustered tree impostors. Their crown faces the camera from the valley
  // and tips as the camera climbs. The sunlit foliage is baked into the atlas.
  const forestLayers: T.InstancedMesh[] = []
  const atlasMat = new T.MeshBasicMaterial({ map: canopy, alphaTest: 0.39 })
  const shade = { value: new T.Color() }
  atlasMat.onBeforeCompile = (shader) => {
    shader.uniforms.treeLight = shade
    shader.vertexShader = 'attribute vec2 tile;\n' + shader.vertexShader
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
       vMapUv=(tile+uv*vec2(.984,.984)+.008)*vec2(.25,.5);`,
      )
      .replace(
        '#include <project_vertex>',
        `
       vec3 origin=instanceMatrix[3].xyz;
       vec3 lateral=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
       vec3 rising=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
       float lean=smoothstep(.1,.94,viewMatrix[1].z);
       vec3 axis=normalize(mix(vec3(0.,1.,0.),rising,.1+.867*lean));
       vec3 wp=origin+lateral*position.x*instanceMatrix[0].x+axis*position.y*instanceMatrix[1].y;
       vec4 mvPosition=viewMatrix*vec4(wp,1.);
       gl_Position=projectionMatrix*mvPosition;`,
      )
    shader.fragmentShader = 'uniform vec3 treeLight;\n' + shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       diffuseColor.rgb*=treeLight;
       diffuseColor.rgb+=vec3(.004,.007,.006)*treeLight;
       `,
    )
  }
  const forestRandom = rng(891),
    rr = forestRandom
  const cells = new Map<number, number[][]>()
  let planted = 0
  for (let i = 0; i < 7050; i++) {
    const x = rr() * 229 - 114.5,
      z = rr() * 190 - 98
    const y = earth(x, z)
    const X = Math.abs(x)
    let w = 3.1 + rr() * 4.78,
      h = w * (0.87 + rr() * 0.57)
    const tile = Math.floor(rr() * 8)
    if (tile % 4 === 2) {
      h *= 1.32
      w *= 0.77
    }
    if (
      Math.hypot(X - 84, z - 54) < 12.6 ||
      Math.hypot(Math.max(0, 62 - X, X - 84), z - 41) < 6.28 ||
      Math.hypot(X - 63.81, z - 34.1) < 6.94
    )
      continue
    if (X < 66 && Math.abs(z - (76 - Math.sqrt(Math.max(0, 76 * 76 - x * x)))) < 5.1 && y + h > -2)
      continue
    if (z > 0 && Math.hypot(X - 18, z - 14) < 10 && y + h > -10) {
      w *= 0.6
      h *= 0.47
    }
    if (Math.abs(z + 52) < 10 && y + h > -4) continue
    const sky = T.MathUtils.clamp((y - earth(x + 4, z - 3)) * 0.082, -0.29, 0.29)
    const k = 0.837 + rr() * 0.328 + 0.33 * noise(x * 0.11, z * 0.128) + sky
    const key = Math.floor((x + 115) / 58) + 4 * Math.floor((z + 98) / 48)
    if (!cells.has(key)) cells.set(key, [])
    cells
      .get(key)!
      .push([
        x,
        y + h * 0.33,
        z,
        w,
        h,
        tile,
        k * (0.55 + rr() * 0.47),
        k * (0.74 + rr() * 0.26),
        k * (0.65 + rr() * 0.62),
      ])
    planted++
  }
  const M = new T.Matrix4(),
    tint = new T.Color()
  for (const list of cells.values()) {
    const geometry = new T.PlaneGeometry(1, 1)
    const tile = new T.InstancedBufferAttribute(new Float32Array(list.length * 2), 2)
    geometry.setAttribute('tile', tile)
    const mesh = new T.InstancedMesh(geometry, atlasMat, list.length)
    let i = 0
    for (const [x, y, z, w, h, n, r, g, b] of list) {
      M.makeScale(w, h, w)
      M.setPosition(x, y, z)
      mesh.setMatrixAt(i, M)
      mesh.setColorAt(i, tint.setRGB(r, g, b))
      tile.setXY(i, n % 4, Math.floor(n / 4))
      i++
    }
    mesh.computeBoundingSphere()
    scene.add(mesh)
    forestLayers.push(mesh)
  }
  // Volumetric foreground trees use four independently tilted subsidiary crowns
  // with branches, so close flyovers have visible parallax.
  const twigs = new Atelier(),
    bark = new T.MeshLambertMaterial({ color: '#5e4837' })
  const sprigs: number[][] = []
  for (let i = 0; i < 345; i++) {
    const x = rr() * 132 - 66,
      z = rr() * 61 - 14
    const y = earth(x, z)
    if (y > -7 || y < -27 || Math.hypot(Math.abs(x) - 17, z - 14) < 10) continue
    const h = 4.75 + rr() * 3.3
    const k = 0.75 + rr() * 0.59
    twigs.cyl(bark, x, y + h * 0.32, z, 0.079, h * 0.74, 5, 1.67)
    for (let j = 0; j < 4; j++) {
      const t = j * 2.3 + rr(),
        a = j === 3 ? 0 : h * 0.17
      const u = x + a * cos(t),
        v = z + a * sin(t),
        top = y + h * (j === 3 ? 0.91 : 0.63 + rr() * 0.15)
      twigs.rod(bark, new V(x, y + h * 0.32, z), new V(u, top - 0.36, v), 0.051)
      sprigs.push([u, top, v, h * (0.327 + rr() * 0.195), k])
    }
  }
  const shrub = new T.Group(),
    sprigGeo = new T.PlaneGeometry(1, 1)
  const variant = new T.InstancedBufferAttribute(new Float32Array(sprigs.length * 2), 2)
  sprigGeo.setAttribute('tile', variant)
  const clumps = new T.InstancedMesh(sprigGeo, atlasMat, sprigs.length)
  sprigs.forEach(([x, y, z, w, k], i) => {
    M.makeScale(w, w * 0.878, w)
    M.setPosition(x, y, z)
    clumps.setMatrixAt(i, M)
    clumps.setColorAt(i, tint.setRGB(k * 0.89, k, k * 0.81))
    variant.setXY(i, i % 2, (i >> 1) % 2)
  })
  shrub.add(clumps)
  twigs.finish(shrub, false)
  scene.add(shrub)
  const paths = new Atelier(),
    stone = standard('#887a60', 0.09, 0.8),
    edge = standard('#c6ac76', 0.18, 0.55)
  for (let s of [-1, 1]) {
    let p = point(s * half)
    paths.cyl(stone, p.x, -4.19, p.z, 5.4, 8.29, 32)
    paths.cyl(edge, p.x, -0.24, p.z, 5.6, 0.32, 32)
    for (let i = 0; i < 38; i++) {
      let a = (tau * i) / 38,
        b = (tau * (i + 1)) / 38,
        v = (t: number) => new V(p.x + sin(t) * 5.39, 1.02, p.z + cos(t) * 5.39)
      if (Math.abs(sin(a + s * half)) > 0.51) {
        paths.rod(edge, v(a), v(b), 0.075)
        paths.rod(edge, v(a), v(a).add(new V(0, -1.15, 0)), 0.063)
      }
    }
  }
  paths.finish(scene)
  return {
    planted,
    update: (night: number, day: number, mist: number, cam: T.Camera, fast: boolean) => {
      shade.value.setRGB(
        0.605 + 0.025 * day - 0.567 * night - 0.17 * mist,
        0.547 + 0.247 * day - 0.488 * night,
        0.506 + 0.288 * day - 0.399 * night,
      )
      shrub.visible = !fast && cam.position.length() < 113
    },
  }
}
export function gondolas(scene: T.Scene) {
  const cabin = new T.Group(),
    frames = new Atelier(),
    a = new Atelier()
  const cable = standard('#21232c', 0.2, 0.39),
    pain = standard('#bb271a', 0.32, 0.26),
    window = standard('#29536a', 0.58, 0.2),
    cream = standard('#f1d79b', 0.41, 0.38)
  const pos = (t: number, j: number) =>
    new V(-156 + t * 324, 9 * (1 - t) + 9 * t - 11 * sin(Math.PI * t), -42 - j * 5.1 - 19 * t)
  for (let j = 0; j < 2; j++) {
    const line = Array.from({ length: 48 }, (_, k) => pos(k / 47, j))
    frames.path(cable, line, 0.128)
    for (let i of [0, 1]) {
      const v = pos(i, j)
      frames.cyl(cable, v.x, v.y - 28, v.z, 0.45, 56, 8, 2)
      frames.box(cable, v.x, v.y, v.z, 0.84, 0.46, 7)
      for (let s of [-1, 1]) {
        frames.rod(cable, new V(v.x, v.y - 6, v.z), new V(v.x, v.y, v.z + 3 * s), 0.17)
        frames.rod(cable, new V(v.x, v.y - 4, v.z), new V(v.x + s * 3, v.y - 54, v.z), 0.21)
      }
    }
  }
  frames.finish(scene, false)
  a.rod(cable, new V(0, 0, 0), new V(0, -1.79, 0), 0.084)
  a.box(cable, 0, -0.01, 0, 0.86, 0.24, 0.26)
  a.box(pain, 0, -1.88, 0, 2.62, 0.32, 2.29)
  a.box(window, 0, -2.75, 0, 2.46, 1.43, 2.13)
  a.box(pain, 0, -3.73, 0, 2.56, 0.68, 2.23)
  a.box(cream, 0, -3.46, 0, 2.574, 0.11, 2.25)
  a.box(cable, 0, -4.11, 0, 2.18, 0.18, 1.97)
  for (let s of [-1, 1])
    for (let x of [-1.19, 0, 1.19]) a.box(cable, x, -2.8, s * 1.048, 0.087, 1.5, 0.098)
  a.finish(cabin, false)
  const cabins = cabin.children.map((source) => {
    const template = source as T.InstancedMesh
    const batch = new T.InstancedMesh(template.geometry, template.material, template.count * 10)
    batch.frustumCulled = false
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(batch)
    return { template, batch }
  })
  const local = new T.Matrix4(),
    result = new T.Matrix4()
  return (time: number, night: number) => {
    window.emissive.set('#ffc475').multiplyScalar(night * 0.54)
    for (let i = 0; i < 10; i++) {
      let t = (i * 0.2 + time * 0.01 + 0.058) % 1
      if (i >= 5) t = 1 - t
      cabin.position.copy(pos(t, i < 5 ? 0 : 1))
      cabin.rotation.z = 0.026 * sin(time * 1.21 + i * 12)
      cabin.updateMatrix()
      for (const { template, batch } of cabins)
        for (let k = 0; k < template.count; k++) {
          template.getMatrixAt(k, local)
          batch.setMatrixAt(i * template.count + k, result.multiplyMatrices(cabin.matrix, local))
        }
    }
    for (const { batch } of cabins) batch.instanceMatrix.needsUpdate = true
  }
}
