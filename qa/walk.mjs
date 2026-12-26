// Multi-touch tests in paused mode with explicit simulation steps.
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
const untilDraw = async () =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
const advance = (dt) => page.evaluate((t) => window.__advanceSimulation(t), dt)
const tap = (id) => page.locator('#' + id).tap()
const rect = (id) => page.locator('#' + id).boundingBox()
const shot = (name) =>
  page.screenshot({ path: 'qa/frames/walk-' + name + '.jpg', quality: 93, scale: 'css' })
try {
  await page.goto(pathToFileURL(resolve('dist-wall/index.html')).href + '?qa')
  await page.waitForFunction(() => window.__getDioramaMetrics)
  await page.evaluate(() => window.__setDioramaState({ atmosphere: 'day' }))
  await tap('enterWalk')
  await untilDraw()
  const start = await metrics()
  checks.enter =
    start.camera === 'firstPerson' && start.walker.s === -33 && start.pose.position[1] > 1.6
  await shot('portrait')
  const pad = await rect('joystick')
  const x = pad.x + pad.width / 2,
    y = pad.y + pad.height / 2
  const up = [x, y - 51]
  await touch('touchStart', [x, y])
  await touch('touchMove', up)
  const go = await advance(1.5)
  checks.forward = go.walker.s - start.walker.s > 2.4 && go.walker.stick && go.walker.moving
  await touch('touchStart', up, [237, 402])
  await touch('touchMove', up, [297, 355])
  const both = await advance(0.8)
  checks.dual =
    both.walker.stick &&
    both.walker.looking &&
    both.walker.s > go.walker.s + 0.9 &&
    both.walker.yaw > 0.3 &&
    both.walker.pitch > 0.09
  await touch('touchEnd')
  const rest = await advance(1)
  checks.release =
    !rest.walker.stick &&
    !rest.walker.looking &&
    !rest.walker.moving &&
    rest.walker.s === both.walker.s
  await tap('follow')
  await tap('pace')
  await touch('touchStart', up)
  const fast = await advance(1)
  checks.fast =
    fast.walker.fast && fast.walker.s - rest.walker.s > 3 && Math.abs(fast.walker.yaw) < 0.001
  await touch('touchMove', [x + 50, y])
  const edge = await advance(2.5)
  checks.edge = edge.walker.v === 1.2
  await touch('touchCancel')
  checks.cancel = !(await metrics()).walker.moving
  await page.setViewportSize({ width: 844, height: 390 })
  await untilDraw()
  const landscape = await metrics()
  checks.rotate = landscape.walker.s === edge.walker.s && landscape.pose.fov === 66
  await page.evaluate(() =>
    window.__setDioramaState({ walk: { s: -29, yaw: 0.2 }, atmosphere: 'day', time: 0 }),
  )
  await shot('landscape')
  const controls = [
    'exitWalk',
    'route',
    'joystick',
    'pace',
    'follow',
    'mood',
    'photoBtn',
    'full',
    'sound',
  ]
  const boxes = await Promise.all(controls.map(rect))
  checks.layout = boxes.every(
    (a, i) =>
      a.x >= 0 &&
      a.y >= 0 &&
      a.x + a.width <= 844 &&
      a.y + a.height <= 390 &&
      boxes.every(
        (b, j) =>
          i === j ||
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y,
      ),
  )
  await tap('follow')
  await page.keyboard.down('w')
  const end = await advance(80)
  await page.keyboard.up('w')
  checks.end = end.walker.s === 74.52
  await page.keyboard.down('s')
  const back = await advance(110)
  await page.keyboard.up('s')
  checks.back = back.walker.s === -74.52
  await tap('exitWalk')
  await untilDraw()
  checks.exit = (await metrics()).camera === 'hero' && (await page.locator('#zoom').isVisible())
  await page.keyboard.press('5')
  await page.keyboard.press('Escape')
  checks.keyboard = (await metrics()).camera === 'hero'
  checks.console = messages.length === 0
  checks.offline = external.length === 0
  const pass = Object.values(checks).every(Boolean)
  await writeFile(
    'qa/walk.json',
    JSON.stringify(
      {
        pass,
        checks,
        messages,
        external,
        start,
        go,
        both,
        rest,
        fast,
        edge,
        landscape,
        boxes,
        end,
        back,
      },
      null,
      2,
    ),
  )
  console.log(checks)
  if (!pass) process.exitCode = 1
} finally {
  await browser.close()
}
