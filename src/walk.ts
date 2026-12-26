import * as T from 'three'
import { radius, half, point } from './bridge'
import { V, sin, cos } from './art'

const clamp = T.MathUtils.clamp
const maxS = radius * half - 0.48
const maxV = 1.2
const keys = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
]
const ui = (id: string) => document.getElementById(id)!
export type WalkerPose = { s?: number; v?: number; yaw?: number; pitch?: number }

// Position along the deck centerline (s) and signed distance from that line (v).
// Relative heading keeps a straight push on the stick aligned with the curved path.
export class Walker {
  active = false
  s = -33
  v = 0
  yaw = 0
  pitch = 0
  target = new V()
  private dx = 0
  private dy = 0
  private lookId: number | null = null
  private stickId: number | null = null
  private centreX = 0
  private centreY = 0
  private size = 0
  private lx = 0
  private ly = 0
  private stride = 0
  private held = new Set<string>()
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  private lastProgress = -1
  private lastMetre = -1
  private fast = false
  constructor(
    view: HTMLCanvasElement,
    private input: () => void,
  ) {
    const stick = ui('joystick')
    const position = (e: PointerEvent) => {
      if (this.stickId !== e.pointerId) return
      const x = e.clientX - this.centreX,
        y = this.centreY - e.clientY
      const r = Math.hypot(x, y)
      const amount = clamp((r / this.size - 0.085) / 0.915, 0, 1)
      this.dx = (x * amount) / Math.max(0.1, r)
      this.dy = (y * amount) / Math.max(0.1, r)
      this.showStick()
      this.input()
    }
    stick.onpointerdown = (e) => {
      if (!this.active || this.stickId !== null || e.button !== 0) return
      e.preventDefault()
      const box = stick.getBoundingClientRect()
      this.centreX = box.left + box.width / 2
      this.centreY = box.top + box.height / 2
      this.size = box.width * 0.321
      this.stickId = e.pointerId
      stick.setPointerCapture(e.pointerId)
      stick.classList.add('grab')
      position(e)
    }
    stick.onpointermove = position
    const stop = (e: PointerEvent) => {
      if (e.pointerId === this.stickId) this.releaseStick()
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      stick.addEventListener(event, stop)
      view.addEventListener(event, (e) => {
        if (e.pointerId === this.lookId) this.lookId = null
      })
    }
    view.addEventListener('pointerdown', (e) => {
      if (!this.active || this.lookId !== null || e.button !== 0) return
      this.lookId = e.pointerId
      this.lx = e.clientX
      this.ly = e.clientY
      view.setPointerCapture(e.pointerId)
    })
    view.addEventListener('pointermove', (e) => {
      if (!this.active || e.pointerId !== this.lookId) return
      const sensitivity = 2.69 / Math.max(360, Math.min(780, innerWidth))
      const x = e.clientX - this.lx,
        y = e.clientY - this.ly
      this.lx = e.clientX
      this.ly = e.clientY
      this.yaw += x * sensitivity
      this.pitch = clamp(this.pitch - y * sensitivity * 0.82, -1.39, 1.36)
      if (x || y) ui('swipeHint').classList.add('used')
      this.input()
    })
    ui('follow').onclick = () => {
      this.yaw = cos(this.yaw) < 0 ? Math.PI : 0
      this.pitch = -0.065
      this.input()
    }
    ui('pace').onclick = () => {
      this.fast = !this.fast
      ui('pace').setAttribute('aria-pressed', String(this.fast))
      ui('pace').title = this.fast ? 'Đi chậm lại' : 'Đi nhanh'
      this.input()
    }
    addEventListener('blur', () => this.clear())
    addEventListener('resize', () => this.clear())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clear()
    })
    addEventListener('keyup', (e) => this.held.delete(e.code))
  }
  key(e: KeyboardEvent) {
    if (!this.active || !keys.includes(e.code)) return false
    e.preventDefault()
    this.held.add(e.code)
    this.input()
    return true
  }
  private showStick() {
    ui('knob').style.transform =
      'translate3d(' + this.size * this.dx + 'px,' + -this.size * this.dy + 'px,0)'
  }
  private releaseStick() {
    this.stickId = null
    this.dx = this.dy = 0
    ui('joystick').classList.remove('grab')
    this.showStick()
    this.input()
  }
  private clear() {
    this.lookId = null
    this.held.clear()
    if (this.stickId !== null) this.releaseStick()
  }
  set(on: boolean, pose: WalkerPose = {}) {
    this.clear()
    this.active = on
    document.body.classList.toggle('walking', on)
    ui('enterWalk').setAttribute('aria-pressed', String(on))
    if (!on) return
    this.s = clamp(pose.s ?? -33, -maxS, maxS)
    this.v = clamp(pose.v ?? 0, -maxV, maxV)
    this.yaw = pose.yaw ?? 0
    this.pitch = clamp(pose.pitch ?? -0.065, -1.39, 1.36)
    this.stride = 0
  }
  get moving() {
    return this.dx !== 0 || this.dy !== 0 || this.held.size > 0
  }
  get status() {
    return {
      s: this.s,
      v: this.v,
      yaw: this.yaw,
      pitch: this.pitch,
      moving: this.moving,
      stick: this.stickId !== null,
      looking: this.lookId !== null,
      fast: this.fast,
    }
  }
  update(dt: number, camera: T.PerspectiveCamera, portrait: boolean) {
    const key = (a: string, b: string) => +(this.held.has(a) || this.held.has(b))
    const forward = this.dy + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown')
    const right = this.dx + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft')
    const d =
      ((this.fast || key('ShiftLeft', 'ShiftRight') ? 3.35 : 1.68) * dt) /
      Math.max(1, Math.hypot(forward, right))
    const beforeS = this.s,
      beforeV = this.v
    const tangent = forward * cos(this.yaw) - right * sin(this.yaw)
    const across = forward * sin(this.yaw) + right * cos(this.yaw)
    this.s = clamp(this.s + (d * tangent * radius) / (radius - this.v), -maxS, maxS)
    this.v = clamp(this.v + d * across, -maxV, maxV)
    const moved = Math.hypot(this.s - beforeS, this.v - beforeV)
    this.stride += moved * 4.65
    const a = this.s / radius
    const heading = a + this.yaw
    const bob = this.reduced ? 0 : sin(2 * this.stride) * 0.012
    camera.position.copy(point(a, 1.624 + bob, this.v))
    this.target
      .set(cos(heading) * cos(this.pitch), sin(this.pitch), sin(heading) * cos(this.pitch))
      .add(camera.position)
    camera.lookAt(this.target)
    camera.fov = portrait ? 86 : 66
    camera.updateProjectionMatrix()
    const progress = Math.round((this.s + 75) * 10)
    if (progress !== this.lastProgress) {
      this.lastProgress = progress
      ui('route').style.setProperty('--progress', progress / 15 + '%')
    }
    const metre = Math.round(this.s + 75)
    if (metre !== this.lastMetre) {
      this.lastMetre = metre
      ui('distance').textContent = metre + ' / 150 m'
    }
  }
}
