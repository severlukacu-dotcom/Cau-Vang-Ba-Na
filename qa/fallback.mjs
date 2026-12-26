import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    (process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : '/usr/bin/chromium'),
  args: ['--disable-webgl'],
})
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto(pathToFileURL(resolve('dist-wall/index.html')).href)
  assert.match(await page.locator('#loader small').innerText(), /WebGL/i)
  assert.ok(await page.getByRole('button', { name: 'Thử lại' }).isVisible())
  assert.ok(await page.locator('#hud').isHidden())
  assert.deepEqual(errors, [])
  console.log('WebGL unavailable • preview and retry OK')
} finally {
  await browser.close()
}
