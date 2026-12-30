// Temporary: sample the roof colour while a material change animates in the 3D view.
import { createRequire } from 'node:module'
import { chromium } from 'playwright-core'
const sharp = createRequire(import.meta.url)(process.env.SHARP_PATH)
const base = 'http://localhost:5173'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' })
const page = await context.newPage()
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)))
await page.goto(base + '/admin/login')
await page.evaluate(() => localStorage.setItem('qf-ui', JSON.stringify({ state: { theme: 'light', sidebarCollapsed: false, enquiryView: 'table', session: { userId: 'u-rohit', signedInAt: new Date().toISOString() } }, version: 1 })))
await page.goto(base + '/admin/studio/editor/dp-seed-1')
await page.locator('svg[role="application"]').waitFor({ timeout: 20000 })
await page.getByRole('tab', { name: '3D', exact: true }).click()
const canvas = page.locator('canvas').first()
await canvas.waitFor({ timeout: 30000 })
await page.waitForTimeout(3000)
for (const t of ['Shadows', 'Edges']) await page.getByRole('button', { name: t, exact: true }).click()
await page.waitForTimeout(1000)
const box = await canvas.boundingBox()
const sample = async (label) => {
  const buf = await page.screenshot({ clip: { x: box.x + box.width * 0.45, y: box.y + box.height * 0.3, width: 24, height: 24 } })
  const { data } = await sharp(buf).raw().toBuffer({ resolveWithObject: true })
  let r = 0, g = 0, b = 0
  for (let i = 0; i < data.length; i += 3) { r += data[i]; g += data[i + 1]; b += data[i + 2] }
  const n = data.length / 3
  console.log(label.padEnd(10), [r / n, g / n, b / n].map((v) => Math.round(v)).join(', '))
}
await page.screenshot({ path: '.shots/studio/fade-probe-before.png' })
await sample('before')
await page.getByRole('tab', { name: 'Materials' }).click()
await page.getByRole('button', { name: 'Use Mild steel — red oxide primer for the structure' }).click()
await page.getByRole('menuitem', { name: 'Roof sheets' }).click()
const t0 = Date.now()
for (let i = 0; i < 8; i++) await sample(`+${Date.now() - t0} ms`)
await page.waitForTimeout(800)
await sample('after')
await page.screenshot({ path: '.shots/studio/fade-probe-after.png' })
await browser.close()
