import score from './assets/clouds.mp3?inline'
import bells from './assets/bells.mp3?inline'
import { rng } from './art'

function bytes(uri: string) {
  const s = atob(uri.substring(uri.indexOf(',') + 1)),
    a = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i)
  return a.buffer
}
// The instrument recordings are embedded. Only the non-musical mountain wind uses noise synthesis.
export async function graph(ctx: BaseAudioContext) {
  const [music, bell] = await Promise.all([score, bells].map((uri) => ctx.decodeAudioData(bytes(uri))))
  const bus = ctx.createGain(),
    master = ctx.createGain(),
    guard = ctx.createWaveShaper()
  const curve = new Float32Array(8193)
  for (let i = 0; i < curve.length; i++) {
    const x = i / 4096 - 1,
      a = Math.abs(x)
    curve[i] = a < 0.58 ? x : Math.sign(x) * (0.58 + 0.222 * Math.tanh((a - 0.58) / 0.222))
  }
  guard.curve = curve
  bus.connect(guard).connect(master).connect(ctx.destination)
  const loop = ctx.createBufferSource()
  loop.buffer = music
  loop.loop = true
  loop.connect(bus)
  loop.start()
  const random = rng(808),
    wind = ctx.createBuffer(2, ctx.sampleRate * 11, ctx.sampleRate)
  for (let k = 0; k < 2; k++) {
    const samples = wind.getChannelData(k)
    for (let j = 0; j < samples.length; j++)
      samples[j] = (random() * 2 - 1) * (0.64 + 0.24 * Math.sin((2 * Math.PI * j) / samples.length))
  }
  const air = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    flow = ctx.createGain()
  filter.type = 'lowpass'
  filter.frequency.value = 520
  filter.Q.value = -4
  flow.gain.value = 0.23
  air.buffer = wind
  air.loop = true
  air.connect(filter).connect(flow).connect(bus)
  air.start()
  let at = -100
  return {
    master,
    ring: (when = ctx.currentTime) => {
      if (when - at < 8) return
      at = when
      let chime = ctx.createBufferSource()
      chime.buffer = bell
      chime.connect(bus)
      chime.start(when)
      flow.gain.setValueAtTime(0.23, when)
      flow.gain.linearRampToValueAtTime(0.41, when + 2.8)
      flow.gain.linearRampToValueAtTime(0.23, when + 7)
    },
  }
}
export class Soundscape {
  ctx?: AudioContext
  engine?: ReturnType<typeof graph>
  enabled = false
  async set(on: boolean) {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.engine = graph(this.ctx)
    }
    this.enabled = on
    if (on) await this.ctx.resume()
    const g = (await this.engine!).master.gain
    g.setTargetAtTime(this.enabled ? 1 : 0, this.ctx.currentTime, 0.078)
    if (!on)
      setTimeout(() => {
        if (!this.enabled) this.ctx?.suspend()
      }, 520)
  }
  async ceremony() {
    if (this.enabled) (await this.engine!)?.ring()
  }
}
export async function audioTest() {
  const c = new OfflineAudioContext(2, 48000 * 67, 48000),
    g = await graph(c)
  g.ring(3)
  g.ring(39)
  const out = await c.startRendering()
  let rms = 0,
    peak = 0
  for (let i = 0; i < 2; i++)
    for (let n of out.getChannelData(i)) {
      rms += n * n
      peak = Math.max(peak, Math.abs(n))
    }
  return { rms: Math.sqrt(rms / out.length / 2), peak, seconds: out.duration }
}
