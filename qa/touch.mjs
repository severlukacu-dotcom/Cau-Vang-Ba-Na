// Independent smoke test with the normal entry point. Does not pass the QA query.
import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeFile, mkdir } from 'node:fs/promises'
const metal = process.platform === 'darwin'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    (metal ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/usr/bin/chromium'),
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=' + (metal ? 'metal' : 'swiftshader'),
    ...(metal ? [] : ['--enable-unsafe-swiftshader']),
  ],
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 3,
  offline: true,
})
page.setDefaultTimeout(220000)
const messages = [],
  external = []
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) messages.push(m.text())
})
page.on('pageerror', (e) => messages.push(String(e)))
page.on('request', (r) => {
  if (!/^(data|file|blob):/.test(r.url())) external.push(r.url())
})
await mkdir('qa/frames', { recursive: true })
const metrics = () => page.evaluate(() => window.__getDioramaMetrics())
const checks = {}
const session = await page.context().newCDPSession(page)
const touch = (type, ...coords) =>
  session.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: coords.map(([x, y], id) => ({ id, x, y, radiusX: 4, radiusY: 4 })),
  })
const pairs = (delta) => [
  [186 - delta, 419],
  [186 + delta, 419],
]
const untilDraw = async () =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
try {
  await page.goto(pathToFileURL(resolve('dist-wall/index.html')).href)
  await page.waitForFunction(() => window.__getDioramaMetrics?.().time > 0)
  const start = await metrics()
  await page.evaluate(() => window.__setDioramaState({ paused: true }))
  const layout = await page.evaluate(() =>
    [...document.querySelectorAll('button,.brand,input')].flatMap((el) => {
      const r = el.getBoundingClientRect()
      return r.width
        ? [
            {
              name: el.getAttribute('aria-label') || el.textContent.trim(),
              inside: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
            },
          ]
        : []
    }),
  )
  await page.screenshot({ path: 'qa/frames/mobile.jpg', quality: 95 })
  checks.start = !start.paused && layout.every((t) => t.inside)
  await touch('touchStart', [124, 450])
  await touch('touchMove', [188, 421])
  await touch('touchEnd')
  await untilDraw()
  const rotated = await metrics()
  checks.drag = Math.abs(rotated.azimuth - start.azimuth) > 0.3
  await touch('touchStart', ...pairs(98))
  await touch('touchMove', ...pairs(51))
  await touch('touchEnd')
  await untilDraw()
  const farther = await metrics()
  checks.pinchOut = farther.distance > rotated.distance * 1.62
  await touch('touchStart', ...pairs(51))
  await touch('touchMove', ...pairs(101))
  await touch('touchEnd')
  await untilDraw()
  const nearer = await metrics()
  checks.pinchIn = nearer.distance < farther.distance * 0.63
  const area = await page.locator('#zoom').boundingBox()
  const x = area.x + area.width / 2
  await touch('touchStart', [x, area.y + area.height * 0.52])
  await touch('touchMove', [x, area.y + area.height * 0.95])
  await touch('touchEnd')
  await untilDraw()
  const slider = await metrics()
  checks.motion =
    start.mobile &&
    slider.framesMoving > 0 &&
    slider.previousFastStats.pixels < start.effectiveResolution[0] * start.effectiveResolution[1] * 0.6
  checks.slider = slider.distance > nearer.distance * 1.4
  await page.waitForFunction(() => !window.__getDioramaMetrics().fastFrame)
  const restored = await metrics()
  checks.restored = restored.effectiveResolution.join() === start.effectiveResolution.join()
  await page.screenshot({ path: 'qa/frames/zoom-mobile.jpg', quality: 93 })
  await page.locator('#resetBtn').tap()
  await untilDraw()
  checks.reset = Math.abs((await metrics()).distance - start.distance) < 0.05
  await page.locator('#mood').tap()
  checks.menu = await page.locator('#list').isVisible()
  await page.locator('[data-look="2"]').tap()
  await untilDraw()
  checks.night = (await metrics()).atmosphere === 'night'
  await page.locator('#tour').tap()
  const after = await page.evaluate(() => window.__advanceSimulation(5))
  checks.tour = after.tour && Math.abs(after.azimuth - start.azimuth) > 0.025
  await page.locator('#minus').tap()
  checks.stop = !(await metrics()).tour
  const dl = page.waitForEvent('download')
  await page.locator('#photoBtn').tap()
  const file = await dl
  checks.download = file.suggestedFilename().endsWith('.jpg') && !(await file.failure())
  checks.console = messages.length === 0
  checks.offline = external.length === 0
  const result = {
    pass: Object.values(checks).every(Boolean),
    checks,
    start,
    layout,
    rotated,
    farther,
    nearer,
    slider,
    restored,
    external,
    messages,
  }
  await writeFile('qa/touch.json', JSON.stringify(result, null, 2))
  console.log(checks)
  if (!result.pass) process.exitCode = 1
} finally {
  await browser.close()
}
