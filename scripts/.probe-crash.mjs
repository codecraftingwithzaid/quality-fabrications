// Temporary: reproduce the renderer crash seen in the QA sweep.
import { chromium } from 'playwright-core'
const base = 'http://localhost:5173'
const width = Number(process.argv[2] ?? 320)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: 'reduce' })
const page = await context.newPage()
page.on('crash', () => console.log('PAGE CRASHED'))
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)))
page.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 200)))
await page.goto(base + '/admin/login')
await page.evaluate(() => localStorage.setItem('qf-ui', JSON.stringify({ state: { theme: 'light', sidebarCollapsed: false, enquiryView: 'table', session: { userId: 'u-rohit', signedInAt: new Date().toISOString() } }, version: 1 })))
const routes = ['/admin/studio', '/admin/studio/projects', '/admin/studio/projects/dp-seed-1', '/admin/studio/projects/dp-seed-1?tab=revisions', '/admin/studio/projects/dp-seed-1?tab=commercial', '/admin/studio/new', '/admin/studio/templates', '/admin/studio/templates/tpl-industrial-shed', '/admin/studio/components', '/admin/studio/materials', '/admin/studio/packages', '/admin/studio/deliverables', '/admin/studio/approvals', '/admin/studio/revisions', '/admin/studio/settings', '/admin/studio/editor/dp-seed-1']
for (const r of routes) {
  const t0 = Date.now()
  try {
    await page.goto(base + r, { waitUntil: 'load', timeout: 30000 })
    await page.waitForTimeout(450)
    const mem = await page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : -1))
    console.log(`${r}  ${Date.now() - t0} ms  heap ${mem} MB`)
  } catch (e) {
    console.log(`${r}  FAILED ${String(e.message).split('\n')[0]}`)
    break
  }
}
await browser.close()
