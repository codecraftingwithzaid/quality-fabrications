import { chromium } from 'playwright-core'
const base = 'http://localhost:5173'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(base + '/admin/login')
await page.evaluate(() => localStorage.setItem('qf-ui', JSON.stringify({ state: { theme: 'light', sidebarCollapsed: false, enquiryView: 'table', session: { userId: 'u-rohit', signedInAt: new Date().toISOString() } }, version: 1 })))
for (const p of ['/admin/clients', '/admin/quotations', '/admin/studio/templates', '/admin/studio/projects']) {
  const t0 = Date.now()
  await page.goto(base + p)
  await page.waitForSelector('main h1', { timeout: 30000 })
  const t1 = Date.now()
  await page.waitForLoadState('networkidle')
  console.log(p, 'h1 after', t1 - t0, 'ms; idle after', Date.now() - t0, 'ms')
}
await browser.close()
