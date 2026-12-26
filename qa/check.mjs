import { chromium } from 'playwright-core'
import { readFile, writeFile, mkdir, readdir, access } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const metal = process.argv.includes('--metal') || process.platform === 'darwin'
if (metal && process.platform !== 'darwin') throw new Error('Chrome Metal yêu cầu macOS.')
const exe =
  process.env.CHROME_PATH ||
  (metal ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/usr/bin/chromium')
await access(exe)
const args = [
  '--use-gl=angle',
  '--use-angle=' + (metal ? 'metal' : 'swiftshader'),
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--disable-dev-shm-usage',
]
if (!metal) args.push('--enable-unsafe-swiftshader')
const path = resolve('dist-wall/index.html'),
  bytes = await readFile(path)
const viewport = { width: 1440, height: 810 },
  messages = [],
  requests = [],
  errors = [],
  external = [],
  screens = [],
  checks = {}
const report = {
  testedAt: new Date().toISOString(),
  platform: process.platform,
  executable: exe,
  args,
  viewport,
  metalRequested: metal,
  metalVerified: false,
  sha256: createHash('sha256').update(bytes).digest('hex'),
  bytes: bytes.length,
  files: await readdir('dist-wall'),
  requests,
  external,
  console: messages,
  errors,
  screens,
  checks,
}
const output = async () => writeFile('qa/report.json', JSON.stringify(report, null, 2) + '\n')
await mkdir('qa/frames', { recursive: true })
const browser = await chromium.launch({ executablePath: exe, args, headless: true, timeout: 90000 })
try {
  report.browser = browser.version()
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, offline: true })
  page.setDefaultTimeout(180000)
  page.on('pageerror', (e) => errors.push(e.toString()))
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) {
      messages.push({ type: m.type(), text: m.text() })
      console.log(m.type(), m.text().slice(0, 220))
    }
  })
  page.on('request', (r) => {
    let uri = r.url()
    if (uri.startsWith('file:')) requests.push('file:///' + uri.split('/').pop())
    else if (!/^(data|blob):/.test(uri)) external.push(uri)
  })
  page.on('crash', () => errors.push('browser page crashed'))
  await page.goto(pathToFileURL(path).href + '?qa', { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__getDioramaMetrics === 'function')
  const boot = await page.evaluate(() => window.__getDioramaMetrics())
  console.log('Renderer', boot.gpu)
  report.boot = boot
  report.metalVerified = !!(metal && /metal/i.test(boot.gpu) && !/swiftshader/i.test(boot.gpu))
  checks.scale =
    boot.dimensions.length === 150 &&
    boot.dimensions.overallWidth === 5 &&
    boot.dimensions.walkingWidth === 3 &&
    boot.dimensions.piers === 7 &&
    boot.dimensions.spans === 8
  checks.people = boot.visitors === 54 && boot.inView > 0
  checks.woods = boot.trees > 6000
  checks.backend = metal ? report.metalVerified : /swiftshader/i.test(boot.gpu)
  await output()
  const names = ['hero', 'walk', 'hands', 'aerial'],
    looks = ['sunset', 'day', 'night', 'mist']
  async function capture(tag, metrics) {
    const filename = 'frames/' + tag + '.jpg'
    const image = await page.screenshot({
      type: 'jpeg',
      quality: 94,
      path: 'qa/' + filename,
      timeout: 180000,
    })
    const rgb = await sharp(image).removeAlpha().raw().toBuffer()
    let white = 0,
      black = 0,
      avg = 0,
      sum2 = 0,
      n = rgb.length / 3
    for (let i = 0; i < rgb.length; i += 3) {
      const l = 0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2]
      avg += l
      sum2 += l * l
      white += Math.min(rgb[i], rgb[i + 1], rgb[i + 2]) >= 250 ? 1 : 0
      black += l < 3 ? 1 : 0
    }
    const mean = avg / n,
      sd = Math.sqrt(sum2 / n - mean * mean)
    const pass =
      sd > 16 && white / n < 0.035 && black / n < 0.4 && metrics.resolution.join() === '1440,810'
    // Sample the fingers, thumb and palm of each hand in the fixed hero view.
    // Normalized to a 960 × 540 reference frame. A whole-frame mean cannot
    // detect a single black hand in a bright landscape.
    let handLight
    if (tag.startsWith('hero-')) {
      const sample = (spots) => {
        const values = []
        for (const [x, y] of spots) {
          const cx = Math.round((x * viewport.width) / 960)
          const cy = Math.round((y * viewport.height) / 540)
          for (let j = -10; j <= 10; j++)
            for (let i = -10; i <= 10; i++) {
              const idx = ((cy + j) * viewport.width + cx + i) * 3
              values.push(0.2126 * rgb[idx] + 0.7152 * rgb[idx + 1] + 0.0722 * rgb[idx + 2])
            }
        }
        values.sort((a, b) => a - b)
        return {
          p10: Math.round(values[Math.floor(values.length * 0.1)]),
          median: Math.round(values[Math.floor(values.length * 0.5)]),
        }
      }
      handLight = {
        left: sample([
          [282, 232],
          [372, 278],
          [410, 389],
        ]),
        right: sample([
          [641, 197],
          [757, 221],
          [697, 298],
        ]),
      }
      const night = tag === 'hero-night'
      checks['stone-' + tag] = Object.values(handLight).every(
        (m) => m.p10 > (night ? 63 : 95) && m.median > (night ? 88 : 132) && m.median < 243,
      )
    }
    screens.push({
      handLight,
      filename,
      mean,
      sd,
      whiteFraction: white / n,
      blackFraction: black / n,
      pass,
      metrics,
    })
    await output()
    console.log(
      new Date().toISOString(),
      tag,
      pass,
      'mean',
      mean.toFixed(2),
      'white %',
      ((white * 100) / n).toFixed(2),
    )
  }
  for (const [i, atmosphere] of looks.entries())
    for (const [j, camera] of names.entries()) {
      const t = [0, 1.85, 5.7, 3.35][j]
      const metrics =
        i + j === 0
          ? boot
          : await page.evaluate((s) => window.__setDioramaState(s), {
              camera,
              atmosphere,
              time: t,
              paused: true,
              ritual: false,
              hud: true,
            })
      checks[camera + '-' + atmosphere] =
        metrics.atmosphere === atmosphere && metrics.camera === camera
      await capture(camera + '-' + atmosphere, metrics)
      if (i + j === 0) {
        report.audio = await page.evaluate(() => window.__testAudio())
        checks.sound =
          report.audio.peak <= 0.82 && report.audio.rms >= 0.12 && report.audio.rms <= 0.15
        console.log('Sound', report.audio)
      }
    }
  const [start, walk] = screens.map((s) => s.metrics)
  const step = walk.visitorPosition.map((v, i) => v - start.visitorPosition[i])
  checks.walking = Math.hypot(...step) > 1 && walk.inView > 0
  const thumbs = await Promise.all(
    screens.map(async ({ filename }, i) => ({
      input: await sharp('qa/' + filename)
        .resize(800, 450)
        .jpeg({ quality: 95 })
        .toBuffer(),
      left: (i % 4) * 808,
      top: Math.floor(i / 4) * 458,
    })),
  )
  await sharp({ create: { width: 3224, height: 1824, channels: 3, background: '#09090e' } })
    .composite(thumbs)
    .jpeg({ quality: 96, chromaSubsampling: '4:4:4' })
    .toFile('qa/overview.jpg')
  const manual = { position: [-53, 13, 42], target: [-10, 1.5, 2], fov: 42 }
  const pose = await page.evaluate((p) => window.__setCameraPose(p), manual)
  checks.pose = pose.pose.position.every((x, i) => Math.abs(x - manual.position[i]) < 0.001)
  await page.keyboard.press('1')
  await page.keyboard.press('m')
  await page.keyboard.press('a')
  await page.keyboard.press('Space')
  const ceremony = await page.evaluate(() => window.__advanceSimulation(4.55))
  checks.resonance =
    ceremony.ritual > 0.995 &&
    ceremony.audio &&
    ceremony.atmosphere === 'sunset' &&
    ceremony.camera === 'hero'
  await capture('resonance', ceremony)
  const recovered = await page.evaluate(() => window.__advanceSimulation(5.1))
  checks.reset = recovered.ritual === 0
  checks.matrices = screens.length === 17 && screens.every((s) => s.pass)
  checks.singleFile = report.files.join() === 'index.html' && requests.length === 1 && !external.length
  checks.cleanConsole = !messages.length && !errors.length
  report.pass = Object.values(checks).every(Boolean)
  report.scope = metal
    ? 'macOS / Chrome Metal'
    : 'Linux / Chromium SwiftShader. Chrome Metal was not run.'
  if (!report.pass) process.exitCode = 1
  console.log('Completed', report.pass, checks)
} catch (e) {
  errors.push(String(e))
  report.pass = false
  process.exitCode = 1
  console.error(e)
} finally {
  await output()
  await browser.close()
}
