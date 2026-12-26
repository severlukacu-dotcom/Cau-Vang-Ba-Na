import * as T from 'three'
import { Atelier, standard, rng, sin, cos, tau, V } from './art'
import { point, half } from './bridge'
import { ground } from './valley'
export function village(scene: T.Scene) {
  const a = new Atelier(),
    stone = standard('#c9af8a', 0, 0.88),
    walls = standard('#f1d2a4', 0, 0.73),
    slate = standard('#3d4a5d', 0.23, 0.62),
    cap = standard('#a58245', 0.55, 0.42)
  const light = standard('#423837', 0.35, 0.4, { emissive: '#ffc36c' })
  const r = rng(4518),
    roof = new T.BoxGeometry()
  function tower(x: number, z: number, w: number, h: number, n: number) {
    a.cyl(stone, x, h * 0.5 - 1, z, w, h + 2, n, 1.08)
    a.cyl(walls, x, h - 1, z, w * 1.12, 1.7, n)
    a.cyl(slate, x, h + w * 1.17, z, 0.14, w * 2.6, n, (w * 1.25) / 0.14)
    a.cyl(cap, x, h + w * 2.55, z, 0.079, 1.84, 6)
    a.ball(cap, x, h + w * 2.55 + 0.94, z, 0.264, 0.33, 0.264, true)
    for (let k = 0; k < n; k++) {
      let t = (k * tau) / n
      for (let y = h - 4; y > 2; y -= 4.3)
        a.box(light, x + w * 0.98 * sin(t), y, z + w * 0.98 * cos(t), 0.71, 1.84, 0.25, t)
    }
  }
  function house(x: number, z: number, h: number, w: number) {
    a.box(walls, x, h / 2 - 5, z, w, h + 10, 8)
    a.box(stone, x, h - 1, z, w + 0.54, 0.4, 8.58)
    a.box(slate, x, h + 0.15, z, w + 0.52, 0.44, 8.56)
    const quat = new T.Quaternion(),
      xx = new V(1, 0, 0)
    for (let s of [-1, 1]) {
      quat.setFromAxisAngle(xx, s * 1.003)
      a.instance(roof, slate, x, h + 1.56, z + s * 2, w + 0.47, 5.16, 0.34, quat)
    }
    for (let y = h - 2.8; y > 1; y -= 3.67) {
      for (let j = -w * 0.5 + 1.35; j < w * 0.5 - 0.9; j += 2.47) {
        a.box(light, x + j, y, z - 4, 0.95, 1.85, 0.11)
        a.box(light, x + j, y, z + 4, 0.95, 1.85, 0.11)
        a.box(stone, x + j, y - 1, z - 4, 1.57, 0.21, 0.63)
      }
    }
  }
  for (let s of [1, -1]) {
    const p = point(s * half)
    // The two lookouts lead to stone paths and a hillside village.
    const walk = new T.CatmullRomCurve3([
      p,
      new V(p.x + 3 * s, 0, p.z + 5),
      new V(p.x + 9 * s, 0, p.z + 8),
      new V(p.x + 15 * s, 0, p.z + 8),
      new V(p.x + 20 * s, 0, p.z + 12),
    ])
    for (let j = 5; j < 39; j++) {
      const q = walk.getPointAt(j / 38),
        t = walk.getTangentAt(j / 38)
      const y = Math.max(1, 1 - ground(q.x, q.z))
      a.box(stone, q.x, -y * 0.5 - 0.13, q.z, 4.7, y, 1.25, Math.atan2(t.x, t.z))
    }
    a.local(84 * s, 0, 54, s * 0.43, 1, () => {
      a.cyl(stone, 0, -15.05, 0, 12, 30, 18, 1.08)
      house(0, 3, 8.7, 19)
      tower(-9, 0, 2.4, 10.3, 8)
      tower(9, 0, 2.4, 11.9, 8)
      if (s === 1) {
        tower(1, 3, 3.72, 17, 8)
        tower(6, 6, 2.16, 14, 8)
        for (let i = 0; i < 3; i++) house(i * 8 - 8, 9 + r() * 2, 6 + r() * 6, 8)
      } else {
        tower(-4, 4, 2.72, 13, 8)
        tower(3, 6, 2.52, 11, 8)
      }
    })
  }
  a.finish(scene, false)
  return (n: number) => (light.emissiveIntensity = 0.07 + n * 2)
}
