import * as T from 'three'
import { Atelier, V, canvas, texture, standard, pbr, sin, cos, tau, rng, surface } from './art'
import sculpture from './assets/sculpture.bin?inline'
import distant from './assets/distant.bin?inline'
export const spanSupports = [-58.75, -40, -21.2, 0, 21.2, 40, 58.75]
export const handAngle = 21.2 / 76
export const radius = 76,
  half = 75 / radius
export function point(angle: number, y = 0, z = 0) {
  return new V(sin(angle) * (radius - z), y, cos(angle) * (z - radius) + radius)
}
// Local Z points towards the inside of the arc. The hand on each side is mirrored.
function unpack(sculpture: string) {
  const data = Uint8Array.from(atob(sculpture.split(',')[1]), (s) => s.charCodeAt(0)).buffer
  const count = new Uint32Array(data, 0, 1)[0]
  const coords = Float32Array.from(new Int16Array(data, 4, 3 * count), (x) => x / 1024)
  const indices = new Uint16Array(data, 4 + count * 6, (data.byteLength - 4 - count * 9) / 2)
  indices.reverse()
  // The sculpture file already contains moss and occlusion in linear colour.
  // Keep the mineral base visible even in a deep crease. Float attributes avoid
  // tightly packed, 3-byte vertex strides on mobile GPUs.
  const baked = new Uint8Array(data, data.byteLength - count * 3)
  const colors = Float32Array.from(baked, (v) => 0.239 + 0.75 * (v / 255))
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(coords, 3))
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  geometry.setIndex(new T.BufferAttribute(indices, 1))
  geometry.computeVertexNormals()
  return geometry
}

// Box-project the fine stone grain at load time. Reuse smooth normals along
// the UV seams so that no triangle edge turns into a hard lighting edge.
function stoneUV(g: T.BufferGeometry) {
  const p = g.getAttribute('position'),
    n = g.getAttribute('normal'),
    c = g.getAttribute('color')
  const src = g.index!.array
  const lookup = new Int32Array(3 * p.count).fill(-1)
  const positions: number[] = [],
    normals: number[] = [],
    colours: number[] = [],
    uv: number[] = [],
    triangles: number[] = []
  const face = new V(),
    a = new V(),
    b = new V(),
    origin = new V()
  for (let i = 0; i < src.length; i += 3) {
    origin.fromBufferAttribute(p, src[i])
    a.fromBufferAttribute(p, src[i + 1]).sub(origin)
    b.fromBufferAttribute(p, src[i + 2]).sub(origin)
    face.crossVectors(a, b)
    const ax = Math.abs(face.x),
      ay = Math.abs(face.y),
      az = Math.abs(face.z)
    const plane = ax > ay && ax > az ? 0 : ay > az ? 1 : 2
    for (let j = i; j < i + 3; j++) {
      const k = src[j],
        slot = k * 3 + plane
      if (lookup[slot] < 0) {
        lookup[slot] = positions.length / 3
        const x = p.getX(k),
          y = p.getY(k),
          z = p.getZ(k)
        positions.push(x, y, z)
        normals.push(n.getX(k), n.getY(k), n.getZ(k))
        colours.push(c.getX(k), c.getY(k), c.getZ(k))
        uv.push((plane === 0 ? z : x) / 5.2, (plane === 1 ? z : y) / 5.2)
      }
      triangles.push(lookup[slot])
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(triangles)
  return g
}
function hands(scene: T.Scene) {
  const geometry = unpack(sculpture),
    simple = unpack(distant)
  const models: T.Mesh[] = []
  const rand = rng(998),
    c = canvas(512)
  const img = c.createImageData(512, 512)
  const cells = Float32Array.from({ length: 512 * 512 }, () => rand())
  function noise(x: number, y: number, n: number) {
    const a = Math.floor(x),
      b = Math.floor(y)
    const p = x - a,
      q = y - b,
      m = n - 1
    const h = (dx: number, dy: number) => cells[((a + dx) & m) + 512 * ((b + dy) & m)]
    return (h(0, 0) * (1 - p) + h(1, 0) * p) * (1 - q) + (h(0, 1) * (1 - p) + h(1, 1) * p) * q
  }
  for (let k = 0; k < img.data.length; k += 4) {
    const x = ((k / 4) % 512) / 512,
      y = Math.floor(k / 2048) / 512
    let n = 0,
      f = 0
    for (let i = 4; i <= 256; i *= 2) {
      const weight = Math.pow(4 / i, 0.37)
      n += weight * noise(x * i, y * i, i)
      f += weight
    }
    const grain = rand() + rand() - 1
    const level = T.MathUtils.clamp(244 + (n / f - 0.5) * 185 + grain * 35, 165, 255)
    const lichen = T.MathUtils.smoothstep(0.5 - n / f, 0.078, 0.19)
    img.data.set([level - lichen * 7, level, level - lichen * 19, 255], k)
  }
  c.putImageData(img, 0, 0)
  // Fractures branch across the calcium crust, thinner than the weather stains.
  const fissure = (x: number, y: number, ang: number, count: number, w: number) => {
    const stroke = new Path2D()
    stroke.moveTo(x, y)
    for (let i = 0; i < count; i++) {
      ang += 0.94 * (rand() - 0.5)
      x += cos(ang) * 3.1
      y += sin(ang) * 3.1
      stroke.lineTo(x, y)
      if (w > 1 && rand() < 0.125)
        fissure(x, y, ang + (rand() < 0.5 ? -0.77 : 0.77), Math.floor(rand() * 15) + 5, w * 0.54)
    }
    c.strokeStyle = 'rgba(142,132,112,.20)'
    c.lineWidth = w * 3
    c.stroke(stroke)
    c.strokeStyle = 'rgba(118,111,97,.74)'
    c.lineWidth = w
    c.stroke(stroke)
  }
  for (let j = 0; j < 52; j++)
    fissure(rand() * 512, rand() * 512, rand() * tau, 9 + rand() * 33, 0.51 + rand() * 1.04)
  // Only the fine surface detail comes from the texture. No custom
  // derivative-based normal perturbation, and no second baked shadow layer.
  const patina = texture(c)
  const mat = standard('#fffefb', 0, 0.91, {
    map: patina,
    vertexColors: true,
    emissive: new T.Color(0.042, 0.043, 0.044),
    emissiveMap: patina,
  })
  const moonFill = new T.Color(0.073, 0.102, 0.156)
  const skyFill = mat.emissive.clone()
  for (let sign of [-1, 1]) {
    const obj = new T.Mesh(geometry, mat),
      t = sign * handAngle
    obj.position.copy(point(t))
    obj.rotation.y = -t
    // The second hand has a flatter knuckle line and a wider fan.
    if (sign > 0) {
      const vary = (g: T.BufferGeometry) => {
        const p = g.getAttribute('position')
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i)
          const t = T.MathUtils.smoothstep(y, 0.3, 9.6)
          p.setXYZ(
            i,
            x + t * (0.48 + 0.053 * x),
            y * (1 - 0.064 * t) + t * 0.31 * sin(x),
            z - 0.45 * t + 0.19 * t * cos(x),
          )
        }
        g.computeVertexNormals()
        return g
      }
      obj.userData.hi = stoneUV(vary(geometry.clone()))
      obj.userData.low = stoneUV(vary(simple.clone()))
    } else {
      obj.userData.hi = geometry
      obj.userData.low = simple
    }
    obj.geometry = obj.userData.hi
    obj.scale.set(sign * 0.96, sign === 1 ? 0.984 : 1.014, 1)
    obj.castShadow = obj.receiveShadow = true
    scene.add(obj)
    models.push(obj)
  }
  stoneUV(geometry)
  stoneUV(simple)
  return (camera: T.Camera, moving: boolean, night: number) => {
    mat.emissive.lerpColors(skyFill, moonFill, night)
    for (const m of models) {
      const d = m.position.distanceTo(camera.position)
      m.geometry = d > 84 || (moving && d > 17) ? m.userData.low : m.userData.hi
    }
  }
}
function lumber() {
  const ctx = canvas(96, 512),
    r = rng(282)
  ctx.fillStyle = '#ad846a'
  ctx.fillRect(0, 0, 96, 512)
  for (let k = 0; k < 510; k++) {
    ctx.beginPath()
    let x = r() * 96,
      y = r() * 512
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + 5, y + 35, x - 4, y + 48, x + 1, y + 170)
    ctx.strokeStyle = k % 2 ? '#71301432' : '#f5dcc426'
    ctx.lineWidth = r() * 1.25
    ctx.stroke()
  }
  ctx.fillStyle = '#4d2817'
  ctx.fillRect(0, 0, 2, 512)
  ctx.fillRect(94, 0, 2, 512)
  for (let y of [36, 475])
    for (let x of [17, 78]) {
      ctx.beginPath()
      ctx.arc(x, y, 2.9, 0, tau)
      ctx.fill()
    }
  return texture(ctx)
}
export function bridge(scene: T.Scene) {
  const detail = hands(scene)
  const a = new Atelier(),
    r = rng(804),
    gold = pbr('brass', '#ddb552', 0.7, 0.36),
    trim = standard('#f1cd77', 0.66, 0.22),
    steel = standard('#a18a66', 0.62, 0.4),
    rail = standard('#ecd087', 0.47, 0.29),
    dark = standard('#60422b', 0.25, 0.67),
    support = standard('#4b433a', 0.31, 0.75),
    green = standard('#304328', 0, 0.83),
    lamp = standard('#ffce6b', 0.3, 0.3, { emissive: '#ffb439' }),
    flowers = ['#aa55bd', '#a264de', '#d474c5', '#eee1db'].map((x) =>
      standard(x, 0.04, 0.7, { emissive: x, emissiveIntensity: 0.13 }),
    ),
    planks = lumber(),
    boards = ['#f2e4d9', '#fff9f4', '#efe6df', '#e0dddc'].map((x) =>
      standard(x, 0.01, 0.69, { map: planks }),
    ),
    leaf = new T.IcosahedronGeometry(1, 0)
  // Five fluted petals sharing one shallow throat. Pack the petal colours in the vertices.
  const petals = new T.BufferGeometry(),
    positions: number[] = [],
    indices: number[] = [],
    tints: number[] = []
  positions.push(0, -0.57, 0)
  tints.push(0.3, 0.135, 0.19)
  for (let k = 0; k < 15; k++) {
    const t = (k * tau) / 15,
      notch = k % 3 === 0,
      r = notch ? 0.44 : 1
    positions.push(cos(t) * r, notch ? 0.27 : 0.68, sin(t) * r)
    tints.push(1, 0.88 + 0.118 * cos(5 * t), 1)
    indices.push(0, ((k + 1) % 15) + 1, 1 + k)
  }
  petals.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  petals.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  petals.setIndex(indices)
  petals.computeVertexNormals()
  for (const f of flowers) {
    f.vertexColors = true
    f.side = T.DoubleSide
  }
  const stems = new T.CylinderGeometry(0.003, 0.005, 1, 3, 1, true)
  const irises = rng(1039)
  // Fractured ornamental rocks at the bases of the wrists.
  const chunks = new Atelier()
  const random = rng(905)
  const rubble = standard('#716e65', 0.02, 0.96, { flatShading: true })
  const rock = new T.DodecahedronGeometry(1, 0)
  for (let s of [-1, 1]) {
    for (let j = 0; j < 27; j++) {
      const angle = handAngle * s + random() * 0.27 - 0.135
      const z = 12.75 + random() * 10
      const p = point(angle, -13.2 - (z - 12.75) * 0.32 + random() * 2, z)
      const w = 1.22 + random() * 2.52
      chunks.instance(
        rock,
        rubble,
        p.x,
        p.y,
        p.z,
        w,
        w * (0.55 + random() * 0.81),
        w * 0.927,
        new T.Quaternion().setFromEuler(new T.Euler(random(), random(), random())),
      )
    }
  }
  chunks.finish(scene, false)
  const plants = new Atelier()
  const railBase = 1.535,
    railTop = 2.074
  const panel = standard('#ad7a35', 0.515, 0.48, { side: T.DoubleSide })
  function band(mat: T.Material, y0: number, z0: number, y1: number, z1: number) {
    a.mesh(
      mat,
      surface(
        180,
        1,
        (s, v) => point((s * 2 - 1) * half, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v),
        48,
        1,
      ),
    )
  }
  function line(mat: T.Material, y: number, z: number, size: number) {
    a.path(
      mat,
      Array.from({ length: 41 }, (_, i) => point((i / 20 - 1) * half, y, z)),
      size,
      126,
    )
  }
  for (const m of [trim, dark, steel, support, rail, green]) m.side = T.DoubleSide
  band(dark, -0.054, -2.49, -0.054, 2.49)
  band(support, -1.46, 1.52, -1.46, -1.52)
  for (let side of [-1, 1]) {
    const edge = side * 2.5
    band(gold, -1.46, side * 1.52, -1.06, side * 2.16)
    band(panel, -1.06, side * 2.16, -0.045, edge)
    band(gold, -0.045, edge, 0.025, edge)
    band(trim, 0.025, edge, 0.025, side * 2.43)
    band(green, 0.022, side * 2.43, 0.022, side * 1.58)
    band(trim, 0.075, side * 1.58, 0.075, side * 1.5)
    band(dark, -0.03, side * 1.5, 0.075, side * 1.5)
    line(trim, -1.041, side * 2.18, 0.045)
    line(trim, -0.158, side * 2.48, 0.047)
    line(rail, 1.16, railTop * side, 0.063)
    line(trim, 0.58, 1.772 * side, 0.039)
    line(rail, 0.14, 1.556 * side, 0.026)
    line(lamp, -0.078, side * 2.498, 0.02)
    for (let j = 0; j < 3; j++) line(steel, 0.713 + j * 0.155, (1.834 + j * 0.073) * side, 0.008)
  }
  for (let k = 0; k < 960; k++) {
    const ang = ((k + 0.5) / 480 - 1) * half,
      v = point(ang)
    a.local(v.x, 0, v.z, -ang, 1, () => {
      const wood = boards[Math.floor(r() * 4)]
      a.mesh(
        wood,
        surface(1, 1, (s, u) => {
          let z = (u - 0.5) * 3
          return new V((s - 0.5) * (150 / 960) * (1 - z / radius), 0, z)
        }),
      )
      for (let s of [-1, 1]) {
        if (k % 3 === 0) {
          a.rod(rail, new V(0, 0.065, s * railBase), new V(0, 1.16, s * railTop), 0.019, true, 0.044)
          a.rod(gold, new V(0, -1.06, s * 2.179), new V(0, -0.055, s * 2.495), 0.012, true, 0.028)
          if (k % 24 === 0) a.ball(lamp, 0, 0.568, s * 1.739, 0.057, 0.043, 0.049, true)
        }
        plants.local(v.x, 0, v.z, -ang, 1, () => {
          const stem = 0.087 + r() * 0.126
          if (k % 2 === 0) plants.instance(leaf, green, 0, 0.077, s * 2.03, 0.318, stem, 0.488)
          for (let j = 0; j < 2; j++) {
            const mat = flowers[Math.floor(r() * 3.2)]
            const z = (1.701 + r() * 0.65) * s
            const stalk = stem + 0.057 + irises() * 0.11
            const x = (r() - 0.5) * 0.191
            plants.instance(stems, green, x, stalk * 0.5, z, 1, stalk, 1)
            plants.instance(
              petals,
              mat,
              x,
              stalk + 0.018 + r() * 0.009,
              z,
              0.047 + 0.021 * irises(),
              0.038,
              0.056,
              new T.Quaternion().setFromEuler(
                new T.Euler(1.1 * (irises() - 0.5), tau * irises(), 1.36 * (irises() - 0.5)),
              ),
            )
          }
        })
      }
    })
  }
  for (const metres of spanSupports) {
    const t = metres / radius
    const v = point(t)
    a.local(v.x, 0, v.z, -t, 1, () => {
      a.cyl(support, 0, -24.5, 0, 0.52, 40, 12, 1.42)
      a.cyl(dark, 0, -6, 0, 0.6, 0.5)
      for (let sign of [-1, 1])
        for (let s of [-1, 1])
          a.rod(support, new V(0, -6, 0), new V(sign * 3.66, -1.48, s * 1.3 + 0.1), 0.198)
      a.box(dark, 0, -1.59, 0, 7.89, 0.283, 2.89)
    })
  }
  a.finish(scene, true)
  const beds = new T.Group()
  plants.finish(beds, false)
  scene.add(beds)
  return (night: number, pulse: number, camera: T.Camera, moving: boolean) => {
    detail(camera, moving, night)
    beds.visible =
      camera.position.length() < 145 &&
      !(moving && camera.position.length() > 46 && camera.position.y > 4)
    lamp.emissiveIntensity = 0.34 + night * 4 + pulse * 4
    gold.emissiveIntensity = 0.135 + night * 1.43 + pulse
    trim.emissive.set('#fd8819').multiplyScalar(0.049 + 0.38 * night + 0.24 * pulse)
    rail.emissive.set('#ffbd46').multiplyScalar(0.055 + 0.45 * night + 0.24 * pulse)
    for (let m of boards) m.emissive.set('#ffb563').multiplyScalar(0.084 * night)
  }
}
