// Batch screenshots: node scripts/shots.mjs out-dir "path|width|height|theme" ...
// height = number for a viewport capture, "full" for full page (scaled to 50% when wide).
import { chromium } from 'playwright-core'
import fs from 'node:fs/promises'

const [, , outDir = '.shots', ...specs] = process.argv
const base = process.env.QA_BASE ?? 'http://localhost:5173'
await fs.mkdir(outDir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })

for (const spec of specs) {
  const [path, w = '1440', h = '900', theme = 'light'] = spec.split('|')
  const context = await browser.newContext({ viewport: { width: Number(w), height: h === 'full' ? 900 : Number(h) }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('google') && errors.push(m.text().slice(0, 200)))
  if (path.startsWith('/admin') && !path.startsWith('/admin/login')) {
    await page.goto(base + '/admin/login')
    await page.evaluate((t) => {
      localStorage.setItem('qf-ui', JSON.stringify({ state: { theme: t, sidebarCollapsed: false, enquiryView: 'table', session: { userId: 'u-rohit', signedInAt: new Date().toISOString() } }, version: 1 }))
    }, theme)
  }
  await page.goto(base + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  if (h === 'full') {
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 90))
      }
      window.scrollTo(0, 0)
    })
    await page.waitForTimeout(600)
  }
  const name = `${path.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home'}-${w}${theme === 'dark' ? '-dark' : ''}${h === 'full' ? '-full' : ''}.png`
  await page.screenshot({ path: `${outDir}/${name}`, fullPage: h === 'full', scale: 'css' })
  const overflow = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const offenders = []
    if (document.documentElement.scrollWidth > vw) {
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect()
        if (r.right > vw + 1 && r.width > 0 && getComputedStyle(el).position !== 'fixed') offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`)
        if (offenders.length > 4) break
      }
    }
    return { scroll: document.documentElement.scrollWidth - vw, offenders }
  })
  console.log(JSON.stringify({ name, ...overflow, errors }))
  await context.close()
}
await browser.close()
