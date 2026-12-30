// Temporary debugging probe (not part of the app).
import { chromium } from 'playwright-core'
const base = process.env.QA_BASE ?? 'http://localhost:5173'
const path = process.argv[2] ?? '/admin/studio/editor/dp-seed-1'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } })
const errors = []
page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)))
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text().slice(0, 300)}`))
await page.goto(base + '/admin/login')
await page.evaluate(() => localStorage.setItem('qf-ui', JSON.stringify({ state: { theme: 'light', sidebarCollapsed: false, enquiryView: 'table', session: { userId: 'u-rohit', signedInAt: new Date().toISOString() } }, version: 1 })))
await page.goto(base + path, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
for (const v of process.argv.slice(3)) {
  await page.getByRole('tab', { name: v, exact: true }).click()
  await page.waitForTimeout(v === '3D' ? 15000 : 800)
  await page.screenshot({ path: `.shots/studio/view-${v}.png` })
}
console.log(JSON.stringify(errors.slice(0, 12), null, 1))
await browser.close()
