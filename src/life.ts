import * as T from 'three'
import { V, rng, sin, cos, tau, standard } from './art'
import { point, half } from './bridge'
export function flight(scene: T.Scene) {
  const rand = rng(731)
  const bird = new T.Object3D()
  const material = standard('#172530', 0.04, 0.68, { side: T.DoubleSide })
  const wing = new T.BufferGeometry()
  wing.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, 0, 0.18, 0.44, 0.11, 0.12, 0.89, 0.043, -0.12, 0.41, 0.056, -0.085, 0, 0, -0.11],
      3,
    ),
  )
  wing.setIndex([0, 1, 3, 0, 3, 4, 1, 2, 3])
  wing.computeVertexNormals()
  const other = wing.clone().scale(-1, 1, 1)
  const left = new T.InstancedMesh(wing, material, 22),
    right = new T.InstancedMesh(other, material, 22)
  const body = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0).scale(0.083, 0.079, 0.374),
    material,
    22,
  )
  const local = new T.Matrix4(),
    world = new T.Matrix4()
  for (const mesh of [left, right, body]) {
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
  }
  const flock = Array.from({ length: 22 }, () => ({
    scale: 0.61 + rand() * 0.51,
    off: rand() * 8,
    d: rand() * 19,
    s: rand(),
    h: rand() * 7,
  }))
  // Golden motes and small sky lanterns. All particles share a single instanced shader.
  const n = 420,
    seed: number[] = [],
    where: number[] = []
  for (let i = 0; i < n; i++) {
    let t = rand() * half * 1.88 - half * 0.94,
      v = point(t, 0, (3.8 + rand() * 20) * (i % 2 ? 1 : -1))
    seed.push(rand(), rand(), rand(), i % 3 ? 0 : 1)
    where.push(v.x, v.z)
  }
  const plane = new T.InstancedBufferGeometry()
  const quad = new T.PlaneGeometry()
  plane.index = quad.index
  plane.attributes = quad.attributes
  plane.setAttribute('seeds', new T.InstancedBufferAttribute(new Float32Array(seed), 4))
  plane.setAttribute('pos', new T.InstancedBufferAttribute(new Float32Array(where), 2))
  plane.instanceCount = n
  const u = { t: { value: 0 }, moon: { value: 0 }, pulse: { value: 0 }, rise: { value: 0 } }
  const glow = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float t,moon,pulse,rise;
      attribute vec4 seeds;attribute vec2 pos;varying vec2 coord;varying float visibleLight,body;
      void main(){
        float a=seeds.x*6.283;
        body=seeds.w;
        float phase=fract(seeds.y+t*(.005+.014*seeds.z)+rise);
        float y=mix(-6.,33.,phase);
        vec3 p=vec3(pos.x+sin(a+t*.29)*3.,y,pos.y+2.6*cos(t*.24+a));
        visibleLight=smoothstep(.0,.14,phase)*(1.-smoothstep(.78,1.,phase))*(.74+.26*cos(t*1.45+a));
        visibleLight*=mix(.31+moon*.47+pulse*.89,moon*.93+pulse,body);
        vec4 pt=viewMatrix*vec4(p,1.);
        pt.xy+=position.xy*(mix(.29,1.86,body)+.142*seeds.z)*(1.+.36*pulse);
        coord=uv*2.-1.;
        gl_Position=projectionMatrix*pt;
      }`,
    fragmentShader: `
      varying vec2 coord;varying float visibleLight,body;
      void main(){
        float d=length(coord);
        float halo=max(0.,exp(-d*5.9)-.0029);
        float box=max(abs(coord.x)*(1.+coord.y*.87),abs(coord.y)*.704);
        float core=mix(1.-smoothstep(.0,.31,d),1.-smoothstep(.102,.14,box),body);
        vec3 col=vec3(1.,.358,.04)*halo*.95+core*mix(vec3(1.88,1.26,.383),vec3(2.21,.64,.058),body);
        gl_FragColor=vec4(col,visibleLight);
      }`,
  })
  const lights = new T.Mesh(plane, glow)
  lights.frustumCulled = false
  scene.add(lights)
  return (t: number, night: number, boost: number, rise: number) => {
    flock.forEach(({ scale, off, d, s, h }, i) => {
      const b = bird
      b.scale.setScalar(scale)
      let g = i < 11 ? 0 : 1
      let a = 0.073 * t + g * 3.14 + 0.038 * off - 0.67
      let radius = 43 + d
      b.position.set(
        radius * sin(a),
        h + 13 - g * 4 + 1.6 * sin(t * 0.38 + off),
        -22 + radius * 0.67 * cos(a) - 9 * g,
      )
      b.rotation.y = a + 1.571
      b.rotation.z = sin(0.64 * t + off) * 0.29
      let angle = 0.13 + 0.5 * sin(t * (4.6 + s) + d) * Math.pow(0.5 + 0.5 * sin(t * 0.97 + off), 2.4)
      b.updateMatrix()
      body.setMatrixAt(i, b.matrix)
      left.setMatrixAt(i, world.multiplyMatrices(b.matrix, local.makeRotationZ(angle)))
      right.setMatrixAt(i, world.multiplyMatrices(b.matrix, local.makeRotationZ(-angle)))
    })
    body.instanceMatrix.needsUpdate =
      left.instanceMatrix.needsUpdate =
      right.instanceMatrix.needsUpdate =
        true
    u.t.value = t
    u.moon.value = night
    u.pulse.value = boost
    u.rise.value = rise
  }
}
