// Responsive QA sweep: every route × required widths. Reports horizontal overflow,
// console/page errors and broken images. Usage: node scripts/qa.mjs [--quick]
import { chromium } from 'playwright-core'

const base = process.env.QA_BASE ?? 'http://localhost:5173'
const quick = process.argv.includes('--quick')
const widths = quick ? [320, 768, 1440] : [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]

const site = ['/', '/about', '/services', '/services/structural-steel-fabrication', '/services/cnc-cutting-bending', '/industries', '/projects', '/projects/pre-engineered-warehouse-pithampur', '/projects/ss-process-tanks-food-plant', '/infrastructure', '/quality-safety', '/contact', '/request-quote', '/privacy', '/terms', '/does-not-exist']
const admin = ['/admin/login', '/admin', '/admin/analytics', '/admin/enquiries', '/admin/enquiries/e-k07', '/admin/clients', '/admin/clients/c02', '/admin/projects', '/admin/projects/p04', '/admin/portfolio', '/admin/portfolio/pf-warehouse', '/admin/portfolio/new', '/admin/services', '/admin/quotations', '/admin/quotations/q01', '/admin/quotations/new', '/admin/invoices', '/admin/invoices/i01', '/admin/invoices/i11/edit', '/admin/payments', '/admin/documents', '/admin/testimonials', '/admin/website', '/admin/google-business', '/admin/team', '/admin/settings',
  '/admin/studio', '/admin/studio/projects', '/admin/studio/projects/dp-seed-1', '/admin/studio/projects/dp-seed-1?tab=revisions', '/admin/studio/projects/dp-seed-1?tab=commercial', '/admin/studio/new', '/admin/studio/templates', '/admin/studio/templates/tpl-industrial-shed', '/admin/studio/templates/sys-stair-dogleg', '/admin/studio/templates/sys-sawtooth-factory', '/admin/studio/templates/tpl-industrial-shed/edit', '/admin/studio/templates?c=equipment-utilities', '/admin/studio/new?template=sys-vertical-tank', '/admin/studio/components', '/admin/studio/materials', '/admin/studio/packages', '/admin/studio/deliverables', '/admin/studio/approvals', '/admin/studio/revisions', '/admin/studio/settings', '/admin/studio/editor/dp-seed-1']

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const issues = []
let checked = 0

async function run(width, theme) {
  const context = await browser.newContext({ viewport: { width, height: width < 768 ? 800 : 900 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  let errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 180)}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/google|maps|gstatic|favicon|ERR_|net::/i.test(m.text())) errors.push(`console: ${m.text().slice(0, 180)}`)
  })
  await page.goto(base + '/admin/login')
  await page.evaluate((t) => localStorage.setItem('qf-ui', JSON.stringify({ state: { theme: t, sidebarCollapsed: false, enquiryView: 'table', session: { userId: 'u-rohit', signedInAt: new Date().toISOString() } }, version: 1 })), theme)
  const routes = theme === 'dark' ? admin : [...site, ...admin]
  for (const path of routes) {
    errors = []
    if (path === '/admin/login') await page.evaluate(() => localStorage.setItem('qf-ui', JSON.stringify({ state: { theme: 'light', session: null }, version: 1 })))
    await page.goto(base + path, { waitUntil: 'load' })
    await page.waitForTimeout(450)
    const result = await page.evaluate(async (deep) => {
      if (deep) {
        for (let y = 0; y < document.body.scrollHeight; y += 700) {
          window.scrollTo(0, y)
          await new Promise((r) => setTimeout(r, 40))
        }
        await new Promise((r) => setTimeout(r, 500))
      }
      const vw = document.documentElement.clientWidth
      const overflow = document.documentElement.scrollWidth - vw
      const offenders = []
      if (overflow > 0) {
        // Only report elements that actually widen the page: skip anything inside a clipping/scrolling ancestor.
        const clipped = (el) => {
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            const o = getComputedStyle(p).overflowX
            if (o !== 'visible') return true
          }
          return false
        }
        for (const el of document.querySelectorAll('body *')) {
          const r = el.getBoundingClientRect()
          const style = getComputedStyle(el)
          if (r.right > vw + 1 && r.width > 0 && style.position !== 'fixed' && style.visibility !== 'hidden' && !clipped(el)) {
            offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 70)} (w ${Math.round(r.width)}, right ${Math.round(r.right)})`)
            if (offenders.length > 3) break
          }
        }
      }
      const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src && !i.src.startsWith('data:')).map((i) => i.src.split('/').pop())
      return { overflow, offenders, broken }
    }, width === 1440 && theme === 'light')
    if (path === '/admin/login') await page.evaluate((t) => localStorage.setItem('qf-ui', JSON.stringify({ state: { theme: t, sidebarCollapsed: false, enquiryView: 'table', session: { userId: 'u-rohit', signedInAt: new Date().toISOString() } }, version: 1 })), theme)
    checked++
    if (result.overflow > 0 || result.broken.length || errors.length) {
      issues.push({ path, width, theme, ...result, errors })
      console.log(JSON.stringify({ path, width, theme, ...result, errors }))
    }
  }
  await context.close()
}

for (const w of widths) await run(w, 'light')
for (const w of quick ? [390] : [390, 1440]) await run(w, 'dark')
await browser.close()
console.log(`\nChecked ${checked} page loads. ${issues.length} with issues.`)
process.exit(issues.length ? 1 : 0)
