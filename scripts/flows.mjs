// End-to-end checks of the main interactive flows against the running app.
import { chromium } from 'playwright-core'

const base = process.env.QA_BASE ?? 'http://localhost:5173'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const results = []
const check = async (name, fn) => {
  try {
    await fn()
    results.push(`PASS  ${name}`)
  } catch (e) {
    results.push(`FAIL  ${name}: ${String(e.message ?? e).split('\n')[0]}`)
  }
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg)
}

await page.goto(base + '/')
await page.evaluate(() => localStorage.clear())

await check('Admin requires sign-in and redirects back after login', async () => {
  await page.goto(base + '/admin/enquiries')
  await page.waitForURL('**/admin/login')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText('Enter your work email').waitFor()
  await page.getByRole('button', { name: 'Fill demo credentials' }).click()
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/admin/enquiries')
})

await check('Quote form validates, submits and the enquiry appears in the admin', async () => {
  await page.goto(base + '/request-quote?service=cnc-cutting-bending')
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await page.getByText('Please enter your full name').waitFor()
  await page.getByText('Describe the requirement in at least 20 characters').waitFor()
  const selected = await page.getByLabel('Service required').inputValue()
  assert(selected === 'CNC Cutting & Bending', `service preset was "${selected}"`)
  await page.getByLabel('Full name').fill('Test Buyer')
  await page.getByLabel('Company name').fill('QA Test Industries')
  await page.getByLabel('Phone number').fill('98765 43210')
  await page.getByLabel('Email').fill('buyer@example.com')
  await page.getByLabel('Project location').fill('Dewas')
  await page.getByLabel('Project description').fill('Need 400 CNC cut base plates, 20 mm IS 2062, delivery in 3 weeks.')
  await page.getByLabel('Attach drawings or documents').setInputFiles({ name: 'base-plates.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') })
  await page.getByText('base-plates.pdf').waitFor()
  await page.locator('input[type="checkbox"]').first().check()
  await page.waitForTimeout(2600)
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await page.getByText('Your enquiry is with our team').waitFor({ timeout: 6000 })
  const ref = await page.locator('.spec.font-semibold').first().textContent()
  assert(ref?.startsWith('QF-ENQ-'), `reference "${ref}"`)
  await page.goto(base + '/admin/enquiries')
  await page.locator('table').getByText('QA Test Industries').first().waitFor()
  await page.locator('table').getByText('QA Test Industries').first().click()
  await page.getByText('base-plates.pdf').waitFor()
})

await check('Theme toggle switches to dark and persists after reload', async () => {
  await page.goto(base + '/admin')
  await page.getByRole('button', { name: /Switch to dark mode/ }).click()
  await page.waitForTimeout(500)
  assert(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'html not dark')
  await page.reload()
  await page.waitForTimeout(400)
  assert(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark not persisted')
  await page.getByRole('button', { name: /Switch to light mode/ }).click()
  await page.waitForTimeout(400)
  await page.goto(base + '/')
  assert(!(await page.evaluate(() => document.documentElement.classList.contains('dark'))), 'public site inherited dark')
})

await check('Command palette opens with Ctrl+K and navigates', async () => {
  await page.goto(base + '/admin')
  await page.getByRole('heading', { level: 1 }).waitFor()
  await page.keyboard.press('Control+k')
  await page.getByPlaceholder('Search or jump to…').fill('Kshipra')
  await page.keyboard.press('Enter')
  await page.waitForURL(/\/admin\/(enquiries|clients|quotations|invoices|projects)\//)
})

await check('Unpublishing a portfolio project removes it from the public site', async () => {
  await page.goto(base + '/admin/portfolio')
  const card = page.locator('li', { hasText: 'Process Pipe Rack & Platforms' })
  await card.getByRole('switch').first().click()
  await page.goto(base + '/projects')
  await page.waitForTimeout(400)
  assert((await page.getByText('Process Pipe Rack & Platforms').count()) === 0, 'still visible on /projects')
  await page.goto(base + '/admin/portfolio')
  await page.locator('li', { hasText: 'Process Pipe Rack & Platforms' }).getByRole('switch').first().click()
  await page.goto(base + '/projects')
  await page.getByText('Process Pipe Rack & Platforms').first().waitFor()
})

await check('Quotation → accept → convert → issue invoice → partial payment', async () => {
  await page.goto(base + '/admin/quotations')
  await page.locator('table').getByText('Utility pipe rack with platforms').first().click()
  await page.getByRole('button', { name: 'Mark accepted' }).click()
  await page.getByRole('button', { name: 'Convert to invoice' }).click()
  await page.waitForURL(/\/admin\/invoices\/.+\/edit/)
  await page.getByRole('button', { name: 'Issue invoice' }).click()
  await page.waitForURL(/\/admin\/invoices\/[^/]+$/)
  await page.getByRole('button', { name: 'Record payment' }).first().click()
  await page.getByLabel('Amount received (₹)').fill('500000')
  await page.getByLabel(/Reference/).fill('UTR123456789')
  await page.getByRole('dialog').getByRole('button', { name: 'Record payment' }).click()
  await page.getByText('Partially Paid').first().waitFor()
})

await check('Enquiry status can be changed from the list menu', async () => {
  await page.goto(base + '/admin/enquiries')
  await page.getByRole('button', { name: /Status: New\. Change status/ }).first().click()
  await page.getByRole('menuitem', { name: 'Contacted' }).click()
  await page.getByText(/moved to Contacted/).waitFor()
})

await check('Pipeline view renders all seven stages', async () => {
  await page.goto(base + '/admin/enquiries')
  await page.getByRole('radio', { name: /Pipeline/ }).click()
  for (const s of ['New', 'Contacted', 'Requirement Discussion', 'Quotation Sent', 'Negotiation', 'Won', 'Lost']) await page.getByRole('region', { name: new RegExp(`^${s}:`) }).waitFor()
  await page.getByRole('radio', { name: /Table/ }).click()
})

await check('Mobile menu opens and navigates', async () => {
  const m = await browser.newContext({ viewport: { width: 375, height: 760 }, reducedMotion: 'reduce' })
  const p = await m.newPage()
  await p.goto(base + '/')
  await p.getByRole('button', { name: 'Open menu' }).click()
  await p.getByRole('dialog').getByRole('link', { name: /Projects/ }).click()
  await p.waitForURL('**/projects')
  await m.close()
})

await check('Services mega menu opens on hover', async () => {
  await page.goto(base + '/')
  await page.getByRole('button', { name: /^Services/ }).hover()
  await page.getByRole('link', { name: /Structural Steel Fabrication/ }).first().waitFor()
})

console.log(results.join('\n'))
if (errors.length) console.log('Page errors:\n' + errors.slice(0, 5).join('\n'))
await browser.close()
