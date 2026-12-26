import { Walker, type WalkerPose } from './walk'
import { visitors, guests } from './visitors'
import { village } from './village'
import { flight } from './life'
import * as T from 'three'
import { V, environment, sin, cos } from './art'
import { atmosphere } from './atmosphere'
import { terrain, gondolas, treesReady } from './valley'
import { bridge, point, spanSupports, radius, half } from './bridge'
import { Soundscape, audioTest } from './audio'
export function startScene() {
  const $ = (s: string) => document.querySelector<HTMLElement>(s)!
  const view = $('#view') as HTMLCanvasElement
  const handheld = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
  const renderer = new T.WebGLRenderer({
    canvas: view,
    antialias: false,
    powerPreference: 'high-performance',
    alpha: false,
    preserveDrawingBuffer: false,
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  renderer.info.autoReset = false
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.18, 1100)
  const light = new T.DirectionalLight(0xffd690, 4.16),
    bounce = new T.DirectionalLight(0xffe4ce, 0.34),
    hemi = new T.HemisphereLight(0xd7e8ff, 0x86768c, 1.18)
  light.position.set(51, 29, -32)
  bounce.position.set(-22, 20, 36)
  light.shadow.mapSize.setScalar(handheld ? 1024 : 2048)
  Object.assign(light.shadow.camera, { left: -51, right: 51, top: 48, bottom: -48, near: 1, far: 155 })
  light.shadow.camera.updateProjectionMatrix()
  light.castShadow = true
  light.shadow.bias = -0.00017
  light.shadow.normalBias = 0.048
  light.shadow.radius = 2
  scene.add(hemi, light, bounce)
  scene.environment = environment()
  scene.environmentIntensity = 0.46
  const haze = (scene.fog = new T.FogExp2(0x9f9fae, 0.0045))
  const deck = bridge(scene)
  const crowd = visitors(scene)
  const woodland = terrain(scene)
  const castle = village(scene)
  const cars = gondolas(scene)
  const birds = flight(scene)
  birds(0, 0, 0, 0)
  const fx = atmosphere(renderer, scene, camera, handheld)
  const audio = new Soundscape(),
    qa = new URLSearchParams(location.search).has('qa')
  const names = ['hero', 'walk', 'hands', 'aerial']
  const skies = ['sunset', 'day', 'night', 'mist']
  const clamp = T.MathUtils.clamp,
    lerp = T.MathUtils.lerp
  const smooth = (t: number) => T.MathUtils.smoothstep(t, 0, 1)
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'))
  const moodButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-look]'))
  const range = $('#zoom') as HTMLInputElement
  const gl = renderer.getContext()
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const gpu = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
  let time = 0,
    night = 0,
    day = 0,
    mist = 0,
    current = 0,
    mood = 0,
    paused = qa,
    hud = true,
    touring = false,
    tourTime = 0
  let release = -999,
    energy = 0,
    rise = 0,
    dirty = true,
    playing = false,
    changed = false
  let width = 0,
    height = 0,
    scale = 1,
    tween = 1
  let quickUntil = 0,
    fastFrame = false,
    framesMoving = 0,
    averageFrameTime = 16.67,
    changeCount = 0,
    settled = 0
  let previousFastStats = { calls: 0, triangles: 0, pixels: 0 },
    pendingControl = false,
    inputAt = 0,
    lastInputMs = 0
  let pinchActive = false
  const input = () => {
    if (!pendingControl) inputAt = performance.now()
    pendingControl = true
    dirty = true
    if (handheld) {
      quickUntil = performance.now() + 235
      dirty = true
    }
  }
  const walker = new Walker(view, input)
  let slow = 0,
    custom = false
  let portrait = innerWidth / innerHeight < 0.91
  const limit = 320
  let minD = 10
  type Vec = [number, number, number]
  type Pose = { position: Vec; target: Vec; fov: number }
  type State = {
    camera?: number | string
    view?: number | string
    atmosphere?: number | string
    mood?: number | string
    time?: number
    ritual?: number | boolean
    resonance?: number | boolean
    hud?: boolean
    paused?: boolean
    zoom?: number
    tour?: boolean
    walk?: boolean | WalkerPose
  }
  function preset(view: number): Pose {
    const frames: Pose[] = portrait
      ? [
          { position: [-65, 24, 33], target: [-9.4, 1.1, 3], fov: 72 },
          { position: [-21, 2.37, 2.91], target: [-9, 1.7, 0.37], fov: 82 },
          { position: [26, 12, 42], target: [22, 1.8, 2], fov: 63 },
          { position: [-142, 166, 26], target: [0, -2, 13], fov: 59 },
        ]
      : [
          { position: [-51, 14, 43], target: [-10, 1.5, 2], fov: 42 },
          { position: [-21, 2.28, 2.965], target: [-10, 1.65, 0.22], fov: 65 },
          { position: [34, 10, 32], target: [19, 2, 2.8], fov: 42 },
          { position: [6, 109, 66], target: [0, -0.5, 14], fov: 44 },
        ]
    return frames[view]
  }
  function polar(p: Pose) {
    const target = new V().fromArray(p.target)
    const { theta, phi, radius } = new T.Spherical().setFromVector3(
      new V().fromArray(p.position).sub(target),
    )
    return { target, yaw: theta, tilt: Math.PI / 2 - phi, d: radius, fov: p.fov }
  }
  let state = polar(preset(0)),
    goal = polar(preset(0)),
    start = polar(preset(0))
  function sync() {
    range.value = String(Math.round((1000 * Math.log(limit / goal.d)) / Math.log(limit / minD)))
    range.style.setProperty('--level', Number(range.value) / 10 + '%')
    range.setAttribute('aria-valuetext', Math.round(goal.d) + ' mét')
  }
  function fly(on: boolean) {
    if (on !== touring) {
      touring = on
      tourTime = 0
      $('#tour').classList.toggle('active', on)
      $('#tour').setAttribute('aria-pressed', String(on))
      $('#tour span').textContent = on ? 'Dừng bay' : 'Bay tự động'
      $('#tour use').setAttribute('href', on ? '#pause' : '#play')
      if (on) choose(0, paused, true)
    }
  }
  function choose(i: number, instant = false, within = false) {
    if (!names[i]) return
    if (walker.active) walker.set(false)
    if (!within) fly(false)
    current = i
    custom = false
    changed = false
    minD = [10, 2.7, 15, 15][i]
    start = { ...state, target: state.target.clone() }
    goal = polar(preset(i))
    goal.yaw += Math.round((start.yaw - goal.yaw) / (Math.PI * 2)) * Math.PI * 2
    tween = instant ? 1 : 0
    if (instant) state = { ...goal, target: goal.target.clone() }
    buttons.forEach((b, j) => {
      b.classList.toggle('active', i === j)
      b.setAttribute('aria-pressed', String(i === j))
    })
    sync()
    dirty = true
  }
  function onFoot(on: boolean, pose: WalkerPose = {}) {
    fly(false)
    show(true)
    if (on) {
      if (tween < 1) {
        tween = 1
        goal = { ...state, target: state.target.clone() }
        sync()
      }
      pinchActive = false
    }
    walker.set(on, pose)
    dirty = true
  }
  function interrupt() {
    input()
    if (tween < 1) {
      tween = 1
      goal = { ...state, target: state.target.clone() }
    }
    fly(false)
    changed = true
    custom = false
  }
  function zoom(d: number) {
    if (walker.active) return
    interrupt()
    goal.d = clamp(d, minD, limit)
    sync()
    dirty = true
  }
  function menu(on: boolean) {
    $('#list').hidden = !on
    $('#mood').setAttribute('aria-expanded', String(on))
  }
  function weather(i: number, immediate = false) {
    if (!skies[i]) return
    mood = i
    if (immediate) {
      night = +(i === 2)
      day = +(i === 1)
      mist = +(i === 3)
    }
    moodButtons.forEach((b, j) => {
      b.classList.toggle('active', i === j)
      b.setAttribute('aria-pressed', String(i === j))
    })
    $('#mood span').textContent = moodButtons[i].textContent
    $('#mood use').setAttribute('href', '#' + ['dusk', 'sun', 'moon', 'cloud'][i])
    menu(false)
    dirty = true
  }
  function show(on: boolean) {
    hud = on
    $('#hud').classList.toggle('off', !on)
    $('#hud').inert = !on
    menu(false)
  }
  function activate() {
    release = time
    $('#magic').classList.add('active')
    audio.ceremony()
    dirty = true
  }
  function sound() {
    playing = !playing
    const icon = () => {
      $('#sound use').setAttribute('href', playing ? '#loud' : '#mute')
      $('#sound').setAttribute('aria-label', playing ? 'Tắt âm thanh' : 'Bật âm thanh')
      $('#sound').classList.toggle('playing', playing)
    }
    icon()
    audio.set(playing).catch(() => {
      playing = false
      icon()
    })
  }
  function size() {
    const px =
      Math.min(
        devicePixelRatio,
        Math.sqrt((handheld ? 615000 : 1960000) / (innerWidth * innerHeight)),
        handheld ? 1.36 : 1.65,
      ) * (qa ? 1 : scale)
    width = Math.round(innerWidth * px)
    height = Math.round(innerHeight * px)
    renderer.setSize(width, height, false)
    fx.resize(width, height)
    camera.aspect = innerWidth / innerHeight
    dirty = true
  }
  function motion(dt: number, immediate = false) {
    const k = immediate ? 1 : 1 - Math.exp(-dt * (pinchActive ? 27 : fastFrame ? 21 : 14))
    const w = immediate ? 1 : 1 - Math.exp(-dt * 3.6)
    day = lerp(day, +(mood === 1), w)
    night = lerp(night, +(mood === 2), w)
    mist = lerp(mist, +(mood === 3), w)
    const elapsed = time - release
    energy = smooth(elapsed / 2.4) * (1 - smooth((elapsed - 5) / 4))
    rise += energy * dt * 0.073
    $('#magic').classList.toggle('active', elapsed >= 0 && elapsed < 9)
    if (walker.active) {
      walker.update(dt, camera, portrait)
      return
    }
    if (touring) {
      tourTime += dt
      if (tourTime > 16) {
        tourTime %= 16
        choose([3, 2, 0, 1][current], false, true)
      }
      if (tween === 1) {
        if (current === 1) {
          let a = -0.28 + 0.63 * smooth((tourTime - 1.5) / 14)
          const p = point(a, 2.39),
            look = point(a + 0.159, 1.78)
          goal = polar({ position: p.toArray(), target: look.toArray(), fov: portrait ? 82 : 64 })
          goal.yaw += Math.round((state.yaw - goal.yaw) / (Math.PI * 2)) * Math.PI * 2
        } else {
          goal.yaw += dt * [0.032, 0, -0.041, 0.057][current]
          goal.tilt = polar(preset(current)).tilt + 0.089 * (1 - cos(tourTime * 0.33))
          goal.d = polar(preset(current)).d * (1 + 0.12 * sin(tourTime * 0.34))
        }
        sync()
      }
    }
    if (tween < 1) {
      tween = immediate ? 1 : Math.min(1, tween + dt / (touring ? 2.68 : 1.32))
      const q = smooth(tween)
      state.target.lerpVectors(start.target, goal.target, q)
      state.d = lerp(start.d, goal.d, q)
      state.fov = lerp(start.fov, goal.fov, q)
      state.yaw = lerp(start.yaw, goal.yaw, q)
      state.tilt = lerp(start.tilt, goal.tilt, q) + 0.23 * sin(q * Math.PI)
    } else {
      state.target.lerp(goal.target, k)
      for (const key of ['d', 'tilt', 'yaw', 'fov'] as const)
        state[key] = lerp(state[key], goal[key], k)
    }
    const { target, d, tilt, yaw } = state

    const high = custom ? tilt : Math.max(tilt, 0.44 * smooth((d - 68) / 125))
    camera.position.setFromSphericalCoords(d, Math.PI * 0.5 - high, yaw).add(target)
    if (!custom) {
      // Camera clearance above both fingers and the forested hillsides during a manual orbit.
      const { x, z } = camera.position
      let minY = lerp(2.13, 14, smooth((Math.hypot(x, z) - 44) / 34))
      minY = Math.max(minY, 30 * (1 - smooth((Math.hypot(Math.abs(x) - 84, z - 54) - 13) / 17)))
      if (changed || tween < 1) {
        for (let j of [-1, 1]) {
          const a = (21.2 / 76) * j,
            p = point(a)
          const dx = x - p.x,
            dz = z - p.z
          let u = dx * cos(a) + dz * sin(a),
            v = -dx * sin(a) + dz * cos(a)
          const f = Math.hypot(Math.max(Math.abs(u) - 7.5, 0), v + 6.3)
          const b = Math.hypot(u - j * 6.7, v - 4.6)
          minY = Math.max(
            minY,
            12 * (1 - smooth((f - 2.1) / 3.7)),
            9.1 * (1 - smooth((b - 2.45) / 2.5)),
          )
        }
      }
      camera.position.y = Math.max(minY, camera.position.y)
    }
    camera.fov = state.fov
    camera.lookAt(target)
    camera.updateProjectionMatrix()
  }
  const scratch = new T.Color()
  function mix(color: T.Color, a: number, b: number, c: number, d: number) {
    color.set(a).multiplyScalar(Math.max(0, 1 - day - night - mist))
    color
      .add(scratch.set(b).multiplyScalar(day))
      .add(scratch.set(c).multiplyScalar(night))
      .add(scratch.set(d).multiplyScalar(mist))
  }
  function draw(dt = 0, immediate = false, preview = false) {
    if (pendingControl) {
      lastInputMs = performance.now() - inputAt
      pendingControl = false
    }
    fastFrame = preview
    if (fastFrame) framesMoving++
    motion(dt, immediate)
    const f = walker.active ? 0 : smooth((state.d - 88) / 230)
    mix(haze.color, 0x8796a6, 0x80b1cc, 0x253259, 0xabc5c3)
    haze.density = (0.0045 - 0.0011 * night - 0.0007 * day + 0.00255 * mist) * (1 - f * 0.75)
    mix(light.color, 0xffd690, 0xfff4da, 0xb3d9ff, 0xffeed6)
    mix(hemi.color, 0xd7e8ff, 0xf2fcff, 0x789bf0, 0xe3f8f6)
    mix(hemi.groundColor, 0x86768c, 0x999483, 0x4a3955, 0x656f67)
    mix(bounce.color, 0xffe4ce, 0xfffbdf, 0xffb452, 0xcee6eb)
    light.intensity = 4.16 - night * 3.39 - day * 0.94 - mist * 2.33
    hemi.intensity = 1.18 + 0.32 * day + 0.34 * mist - 0.26 * night
    bounce.intensity = 0.34 + 0.1 * day + 0.13 * night + energy * 0.91
    scene.environmentIntensity = 0.46 - night * 0.38
    castle(night)
    camera.updateMatrixWorld()
    crowd.update(time, camera, night, walker.active ? walker : undefined)
    woodland.update(night, day, mist, camera, fastFrame)
    deck(night, energy, camera, fastFrame)
    cars(time, night)
    birds(time, night, energy, rise)
    renderer.info.reset()
    fx.render(time, night, day + mist * 0.66, energy, mist, fastFrame)
    if (fastFrame)
      previousFastStats = {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        pixels: fx.draft[0] * fx.draft[1],
      }

    dirty = false
  }
  function metrics() {
    return {
      mobile: handheld,
      fastFrame,
      framesMoving,
      previousFastStats,
      inputToFrameStartMs: lastInputMs,
      effectiveResolution: fastFrame ? fx.draft : [width, height],
      renderScale: scale,
      dimensions: {
        unit: 'm',
        length: radius * half * 2,
        overallWidth: 5,
        walkingWidth: 3,
        bedsEach: 1,
        piers: spanSupports.length,
        spans: spanSupports.length + 1,
        abutments: 2,
      },
      camera: walker.active ? 'firstPerson' : names[current],
      walker: walker.active ? walker.status : null,
      handFaces: 59000,
      atmosphere: skies[mood],
      time,
      paused,
      hud,
      audio: playing,
      tour: touring,
      ritual: energy,
      distance: state.d,
      requestedDistance: goal.d,
      range: [minD, limit],
      azimuth: state.yaw,
      elevation: state.tilt,
      pose: {
        position: camera.position.toArray(),
        target: (walker.active ? walker.target : state.target).toArray(),
        fov: camera.fov,
      },
      gpu,
      resolution: [width, height],
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      trees: woodland.planted,
      hands: 2,
      visitors: guests,
      inView: crowd.count,
      visitorPosition: crowd.first.toArray(),
      cabins: 10,
      birds: 22,
      lanterns: 140,
    }
  }
  function setPose(p: Pose | Vec, target?: Vec, fov = 42) {
    const pose = Array.isArray(p) ? { position: p, target: target || ([0, 0, 0] as Vec), fov } : p
    fly(false)
    if (walker.active) onFoot(false)
    custom = true
    changed = true
    tween = 1
    goal = polar({ ...pose, fov: pose.fov || 42 })
    state = { ...goal, target: goal.target.clone() }
    sync()
    draw(0, true)
    return metrics()
  }
  function setState(s: State) {
    const a = s.view ?? s.camera,
      b = s.atmosphere ?? s.mood
    if (a === 'firstPerson' || s.walk) onFoot(true, typeof s.walk === 'object' ? s.walk : {})
    else if (s.walk === false) onFoot(false)
    if (a !== undefined && a !== 'firstPerson')
      choose(typeof a === 'string' ? names.indexOf(a) : Math.max(0, a - 1), true)
    if (b !== undefined) weather(typeof b === 'string' ? skies.indexOf(b) : b, true)
    if (s.time !== undefined) time = s.time
    if (s.hud !== undefined) show(s.hud)
    if (s.paused !== undefined) paused = s.paused
    if (s.tour !== undefined) fly(s.tour)
    if (s.zoom !== undefined) zoom(polar(preset(current)).d / Math.max(0.01, s.zoom))
    const v = s.ritual ?? s.resonance
    if (v !== undefined) {
      release = v ? time - (typeof v === 'number' ? v : 3) : -999
      rise = v ? 0.15 : 0
    }
    draw(0, true)
    return metrics()
  }
  function photograph() {
    draw()
    view.toBlob(
      (blob) => {
        if (!blob) return
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = 'Cau-Vang-' + skies[mood] + '-' + Date.now() + '.jpg'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      },
      'image/jpeg',
      0.96,
    )
  }
  async function full() {
    if (!document.fullscreenEnabled) {
      show(false)
      return
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      show(false)
    }
  }
  function controls() {
    $('#enterWalk').onclick = () => onFoot(true)
    $('#exitWalk').onclick = () => onFoot(false)
    buttons.forEach((b, i) => (b.onclick = () => choose(i, paused)))
    moodButtons.forEach((b, i) => (b.onclick = () => weather(i, paused)))
    $('#mood').onclick = () => menu($('#list').hidden)
    $('#sound').onclick = sound
    $('#tour').onclick = () => fly(!touring)
    $('#magic').onclick = activate
    $('#full').onclick = full
    $('#photoBtn').onclick = photograph
    $('#resetBtn').onclick = () => choose(current, paused)
    $('#plus').onclick = () => zoom(goal.d * 0.797)
    $('#minus').onclick = () => zoom(goal.d * 1.255)
    range.oninput = () => zoom(limit * Math.pow(minD / limit, Number(range.value) * 0.001))
    range.onwheel = (e) => e.preventDefault()
    document.addEventListener('fullscreenchange', () =>
      $('#full use').setAttribute('href', document.fullscreenElement ? '#shrink' : '#expand'),
    )
    addEventListener('pointerdown', (e) => {
      if (!(e.target as Element).closest('.choice')) menu(false)
    })
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      if (walker.key(e)) return
      const key = e.key.toLowerCase()
      if (key === '5' && !e.repeat) {
        onFoot(!walker.active)
        return
      }
      if (walker.active && key === 'escape') {
        onFoot(false)
        return
      }
      if (walker.active && key === 'r') {
        onFoot(true)
        return
      }
      if (walker.active && key === 'h') {
        show(!hud)
        return
      }
      if (key === '+' || key === '=') zoom(goal.d * 0.9)
      else if (key === '-' || key === '_') zoom(goal.d / 0.9)
      else if (e.repeat) return
      else if (key === 'm' || (e.code === 'Digit3' && e.shiftKey) || (key === '3' && current === 2))
        weather((mood + 1) % 4, paused)
      else if (/^[1-4]$/.test(key)) choose(+key - 1, paused)
      else if (key === 'a') sound()
      else if (key === 'r') choose(current, paused)
      else if (key === 'h') show(!hud)
      else if (key === 't') fly(!touring)
      else if (key === 'f') full()
      else if (key === 'escape') {
        menu(false)
        show(true)
        fly(false)
      } else if (e.code === 'Space') {
        e.preventDefault()
        activate()
      }
    })
    const fingers = new Map<number, T.Vector2>()
    let tap = false,
      travel = 0,
      lastTap = -999,
      timer = 0
    let anchorDistance = 0,
      anchorZoom = 1
    function gap() {
      const [a, b] = fingers.values()
      return Math.max(9, a.distanceTo(b))
    }
    view.addEventListener('pointerdown', (e) => {
      if (walker.active) {
        if (!hud) show(true)
        return
      }
      if (e.button !== 0 || fingers.size >= 2) return
      view.setPointerCapture(e.pointerId)
      fingers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
      if (fingers.size === 2) {
        pinchActive = true
        anchorDistance = gap()
        anchorZoom = goal.d
      }
      tap = fingers.size === 1
      travel = 0
      clearTimeout(timer)
    })
    view.addEventListener('pointermove', (e) => {
      if (walker.active) return
      const p = fingers.get(e.pointerId)
      if (!p) return
      let dx = e.clientX - p.x,
        dy = e.clientY - p.y
      const multiple = fingers.size > 1
      p.set(e.clientX, e.clientY)
      travel += Math.hypot(dx, dy)
      if (travel < 3 && !multiple) return
      tap = false
      interrupt()
      if (multiple) {
        const newGap = gap()
        const z = (anchorZoom * anchorDistance) / newGap
        zoom(z)
        if (z < minD || z > limit) {
          anchorDistance = newGap
          anchorZoom = goal.d
        }
      } else {
        goal.yaw -= (dx * 3.67) / Math.max(440, Math.min(innerWidth, 1000))
        goal.tilt = clamp(goal.tilt + (dy * 2.29) / Math.max(400, innerHeight), 0.004, 1.553)
        dirty = true
      }
    })
    const end = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return
      if (walker.active) return
      pinchActive = fingers.size > 1
      if (fingers.size === 2) {
        anchorDistance = gap()
        anchorZoom = goal.d
      }
      if (!tap) input()
      if (tap && e.type === 'pointerup') {
        const now = performance.now()
        if (now - lastTap < 285) {
          choose(current, paused)
          lastTap = -999
        } else {
          timer = window.setTimeout(() => {
            if (!walker.active) show(!hud)
          }, 290)
          lastTap = now
        }
      }
      tap = false
    }
    for (let name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      view.addEventListener(name, end)
    view.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        zoom(
          goal.d *
            Math.exp(
              clamp(e.deltaY * (e.ctrlKey ? 0.011 : e.deltaMode === 1 ? 0.035 : 0.0014), -0.43, 0.43),
            ),
        )
      },
      { passive: false },
    )
    for (const k of ['gesturestart', 'gesturechange', 'gestureend'])
      document.addEventListener(k, (e) => e.preventDefault(), { passive: false })
    addEventListener('resize', () => {
      const small = innerWidth / innerHeight < 0.91
      if (small !== portrait) {
        portrait = small
        if (!changed && !custom && !walker.active) choose(current, true)
      }
      size()
    })
  }
  let prev = 0
  function loop(now: number) {
    requestAnimationFrame(loop)
    const span = now - prev
    if (document.hidden) {
      prev = now
      return
    }
    const preview =
      handheld &&
      ((walker.active && walker.moving) ||
        pendingControl ||
        performance.now() < quickUntil ||
        (tween < 1 && !paused))
    if (paused && !dirty && !(fastFrame && !preview)) {
      prev = now
      return
    }
    if (!dirty && span < 14) return
    if (!paused && !qa && prev && !preview && !fastFrame && span < 400) {
      averageFrameTime = lerp(averageFrameTime, span, 0.115)
      slow = averageFrameTime > 34 ? slow + 1 : Math.max(0, slow - 2)
      settled = averageFrameTime < 21 ? settled + 1 : 0
      if (now - changeCount > 3600) {
        if (slow >= 14 && scale > 0.69) {
          scale = Math.max(0.68, scale * 0.84)
          slow = 0
          changeCount = now
          size()
        } else if (settled > 165 && scale < 1) {
          scale = Math.min(1, scale / 0.84)
          settled = 0
          changeCount = now
          size()
        }
      }
    }
    const dt = prev ? clamp(span * 0.001, 0, 0.115) : 0.016
    prev = now
    if (!paused) time += dt
    draw(paused ? 0 : dt, paused, preview)
  }
  function init() {
    if (qa) document.documentElement.classList.add('qa')
    size()
    choose(0, true)
    weather(0, true)
    controls()
    draw(0, true)
    Object.assign(window, {
      __getDioramaMetrics: metrics,
      __setDioramaState: setState,
      __setCameraPose: setPose,
      __advanceSimulation: (dt: number) => {
        dt = Math.max(0, dt)
        time += dt
        draw(dt)
        return metrics()
      },
      __testAudio: audioTest,
    })
    $('#loader').style.opacity = '0'
    setTimeout(() => $('#loader').remove(), 550)
    requestAnimationFrame(loop)
  }
  treesReady.then(init).catch(() => {
    const el = document.querySelector('#loader small')
    if (el) el.textContent = 'Không thể khởi tạo cảnh 3D. Hãy mở bằng trình duyệt hỗ trợ WebGL 2.'
  })
}
