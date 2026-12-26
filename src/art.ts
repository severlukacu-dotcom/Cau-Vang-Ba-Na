import * as T from 'three'
export const { PI, sin, cos, pow, abs, sqrt } = Math,
  tau = PI * 2,
  V = T.Vector3
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function canvas(w: number, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d', { willReadFrequently: true })!
}
export function texture(g: CanvasRenderingContext2D, color = true) {
  const t = new T.CanvasTexture(g.canvas)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 2
  if (color) t.colorSpace = T.SRGBColorSpace
  return t
}
export function standard(
  color: string,
  metalness = 0.05,
  roughness = 0.65,
  extra: T.MeshStandardMaterialParameters = {},
) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, ...extra })
}
// Diffuse albedo, relief, gloss variation and glow are all painted in local UV space.
export function pbr(type: string, tint: string, metal: number, rough: number) {
  const n = 256,
    c = canvas(n),
    b = canvas(n),
    r = canvas(n),
    e = canvas(n),
    nn = canvas(n),
    rand = rng(867)
  let im = c.createImageData(n, n),
    height = b.createImageData(n, n),
    gloss = r.createImageData(n, n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 4,
        x = (i * tau) / n,
        y = (j * tau) / n,
        grain = rand() - 0.5
      let m =
        sin(3 * x + sin(y * 4) + 0.6 * sin(7 * x + 3 * y)) * 0.5 +
        cos(y * 6 + x * 2 + sin(x * 4)) * 0.25 +
        sin(13 * x + 3 * y) * 0.1
      let lum = 232 + grain * 19 + m * 9,
        h = 122 + grain * 8
      if (type === 'tile') {
        const rib = pow(0.5 + 0.5 * cos(x * 8), 2.2),
          end = (j % 32) / 32
        lum = 159 + rib * 89 + end * 15 + grain * 15 - (j % 32 === 0 ? 45 : 0)
        h = 90 + rib * 100 + end * 30 + grain * 4
      } else if (type === 'jade') {
        const l = pow(abs(sin(2 * x + 3 * y + m * 2)), 28)
        lum += m * 15 - 24 * l
        h += m * 12 - l * 3
      } else if (type === 'stone') {
        const str = sin(x * 23 + y * 2 + 2.5 * m) + 0.5 * sin(51 * x + sin(y * 3))
        lum = 183 + m * 56 + str * 24 + grain * 50
        h = 123 + m * 73 + str * 31 + grain * 26
      } else if (type === 'lacquer') {
        lum += sin(x * 31 + m) * 9 + grain * 8
        h += sin(x * 31 + m) * 3
      } else if (type === 'brass') {
        lum = 226 + grain * 42 + m * 16
        h = 128 + grain * 10
      }
      for (let a = 0; a < 3; a++) {
        im.data[k + a] = lum
        height.data[k + a] = h
        gloss.data[k + a] = 207 + grain * 36 - m * 24
      }
      im.data[k + 3] = height.data[k + 3] = gloss.data[k + 3] = 255
    }
  c.putImageData(im, 0, 0)
  r.putImageData(gloss, 0, 0)
  b.putImageData(height, 0, 0)
  const ni = nn.createImageData(n, n)
  const H = (x: number, y: number) => height.data[4 * (((x + n) % n) + ((y + n) % n) * n)]
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let v = new V(H(i - 1, j) - H(i + 1, j), H(i, j + 1) - H(i, j - 1), 45).normalize()
      ni.data.set([128 + v.x * 127, 128 + v.y * 127, 128 + v.z * 127, 255], (j * n + i) * 4)
    }
  nn.putImageData(ni, 0, 0)
  e.drawImage(c.canvas, 0, 0)
  const mat = standard(tint, metal, rough, {
    map: texture(c),
    normalMap: texture(nn, false),
    roughnessMap: texture(r, false),
    emissiveMap: texture(e),
    emissive: type === 'brass' ? '#753200' : '#000000',
    emissiveIntensity: 0.32,
    side: T.DoubleSide,
  })
  return mat
}
export function environment() {
  const g = canvas(512, 256),
    bg = g.createLinearGradient(0, 0, 0, 256)
  for (const [i, col] of ['#9daacf', '#ffe9bc', '#ffe6b5', '#856654', '#452e2e'].entries())
    bg.addColorStop(i / 4, col)
  g.fillStyle = bg
  g.fillRect(0, 0, 512, 256)
  for (let k = 0; k < 7; k++) {
    g.fillStyle = '#fffde3'
    g.fillRect(12 + k * 75, 52 + (k % 3) * 12, 23, 52)
  }
  const env = texture(g)
  env.mapping = T.EquirectangularReflectionMapping
  return env
}
type Mat = T.Material
const box = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(1, 1, 1, 10),
  orb = new T.SphereGeometry(1, 10, 7),
  dot = new T.IcosahedronGeometry(1, 0),
  unit = new V(0, 1, 0)
const geoCache = new Map<string, T.BufferGeometry>()
export function frustum(a: number, b: number, sides: number) {
  let k = [a, b, sides].join('/')
  if (!geoCache.has(k)) geoCache.set(k, new T.CylinderGeometry(a, b, 1, sides, 1, false, PI / sides))
  return geoCache.get(k)!
}
export function surface(n: number, m: number, point: (s: number, t: number) => T.Vector3, u = 1, v = 1) {
  const vs: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      let p = point(i / n, j / m)
      vs.push(p.x, p.y, p.z)
      uv.push((i / n) * u, (j / m) * v)
      let k = j * (n + 1) + i
      if (i < n && j < m) idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2)
    }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vs, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
// Primitives sharing a material and geometry use one instanced draw. Other surfaces are batched by material.
export class Atelier {
  private frame = new T.Matrix4()
  private instances = new Map<Mat, Map<T.BufferGeometry, number[]>>()
  private meshes = new Map<Mat, { vs: number[]; ns: number[]; uv: number[]; idx: number[] }>()
  local(x: number, y: number, z: number, angle: number, scale: number, fn: () => void) {
    const old = this.frame
    this.frame = old.clone().multiply(
      new T.Matrix4()
        .makeRotationY(angle)
        .scale(new V(scale, scale, scale))
        .setPosition(x, y, z),
    )
    fn()
    this.frame = old
  }
  instance(
    g: T.BufferGeometry,
    mat: Mat,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rot = new T.Quaternion(),
  ) {
    let group = this.instances.get(mat)
    if (!group) this.instances.set(mat, (group = new Map()))
    let ar = group.get(g)
    if (!ar) group.set(g, (ar = []))
    const m = new T.Matrix4().compose(new V(x, y, z), rot, new V(w, h, d)).premultiply(this.frame)
    ar.push(...m.elements)
  }
  box(mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
    this.instance(box, mat, x, y, z, w, h, d, new T.Quaternion().setFromAxisAngle(unit, a))
  }
  cyl(mat: Mat, x: number, y: number, z: number, r: number, h: number, side = 10, b = 1) {
    this.instance(side === 10 && b === 1 ? cylinder : frustum(1, b, side), mat, x, y, z, r, h, r)
  }
  ball(mat: Mat, x: number, y: number, z: number, w: number, h = w, d = w, simple = false) {
    this.instance(simple ? dot : orb, mat, x, y, z, w, h, d)
  }
  rod(mat: Mat, a: T.Vector3, b: T.Vector3, r: number, rect = false, depth = r * 2) {
    let dir = b.clone().sub(a),
      l = dir.length()
    if (l < 0.00001) return
    let p = b.clone().lerp(a, 0.5),
      rot = new T.Quaternion().setFromUnitVectors(unit, dir.normalize())
    this.instance(
      rect ? box : frustum(1, 1, 6),
      mat,
      p.x,
      p.y,
      p.z,
      rect ? r * 2 : r,
      l,
      rect ? depth : r,
      rot,
    )
  }
  mesh(mat: Mat, g: T.BufferGeometry) {
    const q = g.applyMatrix4(this.frame)
    let data = this.meshes.get(mat)
    if (!data) this.meshes.set(mat, (data = { vs: [], ns: [], uv: [], idx: [] }))
    let start = data.vs.length / 3,
      att = q.attributes
    for (const v of att.position.array) data.vs.push(v)
    for (const v of att.normal.array) data.ns.push(v)
    for (const v of att.uv.array) data.uv.push(v)
    if (q.index) for (const i of q.index.array) data.idx.push(i + start)
    else for (let i = 0; i < att.position.count; i++) data.idx.push(start + i)
  }
  path(mat: Mat, ps: T.Vector3[], size: number, segments = ps.length * 2) {
    this.mesh(mat, new T.TubeGeometry(new T.CatmullRomCurve3(ps), segments, size, 5))
  }
  finish(scene: T.Object3D, shadow = true) {
    function install(m: T.Mesh) {
      m.castShadow = shadow
      m.receiveShadow = shadow
      scene.add(m)
    }
    for (const [mat, pool] of this.instances)
      for (const [geo, ar] of pool) {
        const mesh = new T.InstancedMesh(geo, mat, ar.length / 16)
        mesh.instanceMatrix.array.set(ar)
        install(mesh)
      }
    for (const [mat, data] of this.meshes) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(data.vs, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(data.ns, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(data.uv, 2))
      g.setIndex(data.idx)
      install(new T.Mesh(g, mat))
    }
    this.instances.clear()
    this.meshes.clear()
  }
}
