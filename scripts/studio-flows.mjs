// End-to-end checks of the Design Studio workflow against the running app.
// node scripts/studio-flows.mjs   (QA_BASE=http://localhost:4173 for a preview build)
import fs from 'node:fs'
import { chromium } from 'playwright-core'
const base = process.env.QA_BASE ?? 'http://localhost:5173'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const context = await browser.newContext({ viewport: { width: 1600, height: 950 }, reducedMotion: 'reduce', acceptDownloads: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e).slice(0, 240)))
page.on('console', (m) => m.type() === 'error' && !/favicon|google/i.test(m.text()) && errors.push(m.text().slice(0, 240)))
const results = []
// ONLY=<text> runs just the checks whose name contains it (for checks that do not depend on earlier ones).
const only = process.env.ONLY
const check = async (name, fn) => {
  if (only && !name.includes(only)) return
  const t0 = Date.now()
  try {
    await fn()
    results.push(`PASS  ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`)
  } catch (e) {
    results.push(`FAIL  ${name}: ${String(e.message ?? e).split('\n')[0]}`)
    await page.screenshot({ path: `.shots/studio/fail-${results.length}.png` }).catch(() => {})
  }
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg)
}
const as = async (userId) => {
  await page.evaluate((id) => localStorage.setItem('qf-ui', JSON.stringify({ state: { theme: 'light', sidebarCollapsed: false, enquiryView: 'table', session: { userId: id, signedInAt: new Date().toISOString() } }, version: 1 })), userId)
}
const toast = (text) => page.locator('[data-sonner-toast]').filter({ hasText: text }).first().waitFor({ timeout: 15000 })

await page.goto(base + '/admin/login')
await page.evaluate(async () => {
  localStorage.clear()
  await new Promise((r) => {
    const req = indexedDB.deleteDatabase('qf-studio-db')
    req.onsuccess = req.onerror = req.onblocked = () => r(null)
  })
})
await as('u-vikram')
let editorUrl = ''
let projectUrl = ''

await check('Designer creates a drawing project from a template with edited dimensions', async () => {
  await page.goto(base + '/admin/studio/new')
  await page.getByRole('radio', { name: /Industrial shed — portal frame/ }).click()
  await page.getByLabel('Length').fill('36')
  await page.getByLabel('Length').press('Enter')
  await page.getByRole('combobox', { name: 'Customer' }).click()
  await page.getByRole('option', { name: 'Narmada Agro Foods Pvt. Ltd.' }).click()
  await page.getByRole('button', { name: /Create and open editor/ }).click()
  await page.waitForURL(/\/admin\/studio\/editor\//, { timeout: 20000 })
  editorUrl = page.url()
  await page.locator('svg[role="application"]').waitFor()
  assert((await page.getByLabel('Length').inputValue()) === '36000', 'editor did not receive the edited length')
})

await check('Editing a parameter regenerates the plan and the dimensions', async () => {
  await page.getByLabel('Bays').fill('6')
  await page.getByLabel('Bays').press('Enter')
  const plan = page.locator('svg[role="application"]')
  await plan.locator('text', { hasText: /^7$/ }).first().waitFor({ timeout: 5000 })
  assert((await plan.locator('text', { hasText: /^6000$/ }).count()) >= 6, 'bay dimensions did not update to 6 × 6000')
  await page.getByText('All changes saved').first().waitFor({ timeout: 8000 })
})

await check('Line tool with typed length creates a member; undo and redo work', async () => {
  const svg = page.locator('svg[role="application"]')
  const box = await svg.boundingBox()
  await svg.click({ position: { x: box.width * 0.5, y: box.height * 0.82 } })
  await page.keyboard.press('Escape')
  await page.keyboard.press('l')
  await svg.click({ position: { x: box.width * 0.3, y: box.height * 0.85 } })
  await page.keyboard.type('5000')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.locator('aside[aria-label="Properties"]').getByText('Member 1').first().waitFor({ timeout: 5000 }).catch(async () => {
    await page.getByRole('tab', { name: 'Objects' }).click()
    await page.getByRole('button', { name: 'Member 1', exact: true }).waitFor({ timeout: 3000 })
  })
  await page.keyboard.press('Control+z')
  await page.getByRole('tab', { name: 'Objects' }).click()
  assert((await page.getByRole('button', { name: 'Member 1', exact: true }).count()) === 0, 'undo did not remove the member')
  await page.keyboard.press('Control+y')
  await page.getByRole('button', { name: 'Member 1', exact: true }).waitFor({ timeout: 3000 })
  await page.getByRole('tab', { name: 'Structure' }).click()
})

await check('Save creates a version; the model is reconstructed after reload', async () => {
  await page.keyboard.press('Control+s')
  await toast('Saved as version 1')
  await page.reload()
  await page.locator('svg[role="application"]').waitFor()
  assert((await page.getByLabel('Bays').inputValue()) === '6', 'bays not restored after reload')
  await page.getByRole('tab', { name: 'Objects' }).click()
  await page.getByRole('button', { name: 'Member 1', exact: true }).waitFor({ timeout: 3000 })
  await page.getByRole('tab', { name: 'Structure' }).click()
})

await check('Unsaved changes survive a reload and can be recovered', async () => {
  await page.getByLabel('Bays').fill('7')
  await page.getByLabel('Bays').press('Enter')
  await page.reload()
  await page.getByText(/Unsaved changes from .* were found/).waitFor({ timeout: 10000 })
  await page.getByRole('button', { name: 'Restore them' }).click()
  await page.waitForFunction(() => (document.querySelector('#' + CSS.escape([...document.querySelectorAll('label')].find((l) => l.textContent === 'Bays')?.htmlFor ?? 'x')) ?? {}).value === '7', null, { timeout: 5000 })
  await page.getByText('All changes saved').first().waitFor({ timeout: 8000 })
})

await check('2D views (elevation, section) and the 3D view render from the same model', async () => {
  for (const v of ['Front', 'Section', 'Left']) {
    await page.getByRole('tab', { name: v, exact: true }).click()
    await page.locator('svg[role="application"] polygon').first().waitFor()
  }
  await page.getByRole('tab', { name: '3D', exact: true }).click()
  await page.locator('canvas').first().waitFor({ timeout: 30000 })
  await page.waitForTimeout(2500)
  assert((await page.getByText('3D view is unavailable').count()) === 0, '3D view failed to start')
  await page.getByRole('button', { name: 'Front view', exact: true }).click()
  await page.getByRole('tab', { name: 'Plan', exact: true }).click()
})

await check('Drawing sheets preview as a watermarked vector set', async () => {
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const dlg = page.getByRole('dialog')
  await dlg.getByText('Watermark applied').waitFor()
  const svgText = await dlg.locator('[role="img"] svg').first().innerHTML()
  assert(svgText.includes('CONCEPT PREVIEW') && svgText.includes('NOT FOR CONSTRUCTION'), 'watermark missing from the sheet content')
  const [download] = await Promise.all([page.waitForEvent('download'), dlg.getByRole('button', { name: 'PDF', exact: true }).click()])
  assert(download.suggestedFilename().endsWith('-preview.pdf'), `unexpected PDF name ${download.suggestedFilename()}`)
  await page.keyboard.press('Escape')
})

await check('Designer submits the revision; the editor locks', async () => {
  await page.getByRole('button', { name: 'Validate design' }).click()
  await page.getByRole('button', { name: 'Submit for review' }).click()
  await page.getByLabel('What changed').fill('First issue for client review')
  await page.getByRole('button', { name: 'Submit revision' }).click()
  await toast('Revision A submitted for review')
  await page.keyboard.press('Escape')
  await page.getByText(/is with the reviewer/).first().waitFor({ timeout: 5000 })
  projectUrl = editorUrl.replace('/editor/', '/projects/')
})

await check('Author cannot approve; the reviewer approves on the Approvals page', async () => {
  await page.goto(base + '/admin/studio/approvals')
  assert((await page.getByRole('button', { name: /^Review$/ }).count()) === 0, 'designer should not see Review')
  await as('u-sameer')
  await page.goto(base + '/admin/studio/approvals')
  await page.getByRole('button', { name: /^Review$/ }).first().click()
  const approve = page.getByRole('dialog').getByRole('button', { name: 'Approve' })
  await page.waitForFunction(() => [...document.querySelectorAll('[role="dialog"] button')].some((b) => b.textContent?.includes('Approve') && !b.disabled), null, { timeout: 15000 })
  await approve.click()
  await toast('Revision A approved')
})

let invoiceId = ''
await check('Sales prices the package and raises a quotation through the existing Sales module', async () => {
  await as('u-neha')
  await page.goto(projectUrl + '?tab=commercial')
  await page.getByLabel('Package').selectOption('pkg-standard')
  await page.getByRole('button', { name: 'Create drawing order' }).click()
  await page.getByRole('button', { name: 'Approve proposal' }).click()
  await page.getByRole('button', { name: 'Create quotation' }).click()
  await page.waitForURL(/\/admin\/quotations\/[^/]+$/)
  await page.getByText(/Engineering drawings/).first().waitFor()
})

await check('Quotation converts to an invoice, the invoice is issued and paid in Finance', async () => {
  await page.goto(projectUrl + '?tab=commercial')
  await page.getByText('Quoted').first().waitFor()
  await page.getByRole('button', { name: 'Convert quotation to invoice' }).click()
  await page.waitForURL(/\/admin\/invoices\/[^/]+$/)
  invoiceId = page.url().split('/').pop()
  await page.goto(`${base}/admin/invoices/${invoiceId}/edit`)
  await page.getByRole('button', { name: 'Issue invoice' }).click()
  await page.waitForURL(/\/admin\/invoices\/[^/]+$/)
  await page.goto(projectUrl + '?tab=commercial')
  await page.getByText('Awaiting Payment').first().waitFor()
  await page.goto(`${base}/admin/invoices/${invoiceId}`)
  await page.getByRole('button', { name: 'Record payment' }).first().click()
  await page.getByLabel(/Reference/).fill('UTR7788990011')
  await page.getByRole('dialog').getByRole('button', { name: 'Record payment' }).click()
  await page.getByText('Paid').first().waitFor()
  await page.goto(projectUrl)
  await page.getByText('Paid', { exact: true }).first().waitFor()
})

await check('Released deliverable is generated from the approved revision and released', async () => {
  await page.goto(projectUrl + '?tab=deliverables')
  await page.getByText('Release gate open: approved and paid').waitFor()
  await page.getByRole('button', { name: 'Generate files' }).click()
  await toast('drawing set generated')
  await page.getByRole('button', { name: 'Release', exact: true }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Release' }).click()
  await toast('Deliverable released')
  await page.getByText('Delivered', { exact: true }).first().waitFor()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Download .*-drawings\.pdf$/ }).first().click()])
  assert(download.suggestedFilename().endsWith('-drawings.pdf'), 'clean PDF did not download')
})

await check('Read-only viewer cannot create designs and opens the editor read-only', async () => {
  await as('u-priya')
  await page.goto(base + '/admin/studio/new')
  await page.getByText('Not available for your Studio role').waitFor()
  await page.goto(editorUrl)
  await page.getByText(/View only/).first().waitFor({ timeout: 15000 })
})

await check('Members without a Studio role do not see the Design Studio', async () => {
  await as('u-anjali')
  await page.goto(base + '/admin')
  assert((await page.getByRole('link', { name: 'Design Studio Overview' }).count()) === 0, 'Design Studio visible in the sidebar')
  await page.goto(base + '/admin/studio')
  await page.getByText('No Design Studio access').waitFor()
})

await check('3D view: X-ray, wireframe, section clip, explode, assembly sequence, material change and placement', async () => {
  await as('u-rohit')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const before = errors.length
  await page.goto(base + '/admin/studio/editor/dp-seed-1')
  await page.locator('svg[role="application"]').waitFor({ timeout: 20000 })
  await page.getByRole('tab', { name: '3D', exact: true }).click()
  const canvas = page.locator('canvas').first()
  await canvas.waitFor({ timeout: 30000 })
  await page.waitForTimeout(2500)
  const shot = async (name) => (await canvas.screenshot(name ? { path: '.shots/studio/' + name + '.png' } : {})).toString('base64')
  const solid = await shot()
  const views = {}
  for (const mode of ['X-ray', 'Wire']) {
    await page.getByRole('radio', { name: mode, exact: true }).click()
    await page.waitForTimeout(500)
    views[mode] = await shot()
  }
  await page.getByRole('radio', { name: 'Solid', exact: true }).click()
  await page.getByLabel('Section clipping axis').selectOption('y')
  await page.waitForTimeout(500)
  views.cut = await shot()
  await page.getByLabel('Section clipping axis').selectOption('')
  await page.getByLabel('Exploded view').fill('1')
  await page.waitForTimeout(1200)
  views.exploded = await shot()
  await page.getByLabel('Exploded view').fill('0')
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Assembly sequence' }).click()
  await page.waitForTimeout(400)
  views.assembling = await shot()
  for (const [k, v] of Object.entries(views)) assert(v !== solid, k + ' looks the same as the solid view')
  await page.waitForTimeout(10500)
  await page.getByRole('tab', { name: 'Materials' }).click()
  await page.getByRole('button', { name: 'Use Bare Galvalume roofing sheet for the structure' }).click()
  await page.getByRole('menuitem', { name: 'Roof sheets' }).click()
  await page.waitForTimeout(120)
  await shot('fade-mid')
  await page.waitForTimeout(900)
  const after = await shot('fade-end')
  assert(after !== solid, 'roof material change not visible')
  await page.getByRole('tab', { name: 'Library' }).click()
  await page.getByRole('button', { name: 'Insert', exact: true }).first().click()
  await page.waitForTimeout(150)
  await shot('place-mid')
  await page.waitForTimeout(900)
  await shot('place-end')
  assert((await page.getByText('3D view is unavailable').count()) === 0, '3D view failed')
  assert(errors.length === before, 'page errors during the 3D check: ' + errors.slice(before).join(' | '))
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

let dxfExport = null
await check('2D drafting: typed lengths, window selection, align, group, dimension and text note', async () => {
  await as('u-rohit')
  await page.goto(base + '/admin/studio/editor/dp-seed-1')
  const svg = page.locator('svg[role="application"]')
  await svg.waitFor({ timeout: 20000 })
  await page.waitForTimeout(800)
  const box = await svg.boundingBox()
  const at = (fx, fy) => ({ x: box.width * fx, y: box.height * fy })
  const abs = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy]
  await page.getByRole('tab', { name: 'Objects' }).click()
  const count = async (label) => Number((await page.getByRole('button', { name: new RegExp('^' + label) }).first().innerText()).match(/(\d+)\s*$/)?.[1])
  const before = await page.getByRole('button', { name: /^Member \d+$/ }).allInnerTexts()
  const notesBefore = await count('Dimensions & annotations')
  await svg.click({ position: at(0.5, 0.97) })
  await page.keyboard.press('Escape')
  for (const [fx, fy, len] of [[0.3, 0.86, '4000'], [0.34, 0.9, '6000']]) {
    await page.keyboard.press('l')
    await svg.click({ position: at(fx, fy) })
    await page.keyboard.type(len)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
  }
  const added = (await page.getByRole('button', { name: /^Member \d+$/ }).allInnerTexts()).filter((n) => !before.includes(n))
  assert(added.length === 2, 'expected two new members, got ' + added.join(', '))
  await page.keyboard.press('v')
  const [x0, y0] = abs(0.27, 0.835)
  const [x1, y1] = abs(0.66, 0.935)
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 6 })
  await page.mouse.move(x1, y1, { steps: 6 })
  await page.mouse.up()
  await page.getByText('2 selected').first().waitFor({ timeout: 5000 })
  await page.getByRole('button', { name: 'Align left' }).click()
  const coords = async (name) => {
    await page.getByRole('button', { name, exact: true }).click()
    const v = async (l) => Number(await page.getByLabel(l, { exact: true }).inputValue())
    return { sx: await v('Start X'), sy: await v('Start Y'), ex: await v('End X'), ey: await v('End Y') }
  }
  const a = await coords(added[0])
  const b = await coords(added[1])
  assert(Math.abs(Math.abs(a.ey - a.sy) - 4000) < 0.5 && Math.abs(Math.abs(b.ey - b.sy) - 6000) < 0.5, 'typed lengths not exact: ' + JSON.stringify([a, b]))
  assert(Math.abs(Math.min(a.sy, a.ey) - Math.min(b.sy, b.ey)) < 0.5, 'align left did not line up the members: ' + JSON.stringify([a, b]))
  await page.getByRole('button', { name: added[0], exact: true }).click()
  await page.getByRole('button', { name: added[1], exact: true }).click({ modifiers: ['Shift'] })
  await page.getByText('2 selected').first().waitFor({ timeout: 5000 })
  await page.keyboard.press('Control+g')
  await page.getByRole('button', { name: /^Group \d+/ }).first().waitFor({ timeout: 5000 })
  await page.keyboard.press('Escape')
  await page.keyboard.press('d')
  const startX = 0.3 // both members now start here
  await svg.click({ position: at(startX, 0.86) })
  await svg.click({ position: at(startX, 0.9) })
  await svg.click({ position: at(startX - 0.05, 0.88) })
  await page.keyboard.press('Escape')
  await page.keyboard.press('t')
  await svg.click({ position: at(0.78, 0.88) })
  await page.getByLabel('Annotation text').fill('QA note')
  await page.getByLabel('Annotation text').press('Enter')
  await svg.locator('text', { hasText: 'QA note' }).first().waitFor({ timeout: 5000 })
  await page.keyboard.press('Escape')
  const notesAfter = await count('Dimensions & annotations')
  assert(notesAfter === notesBefore + 2, 'expected a dimension and a note, annotations ' + notesBefore + ' -> ' + notesAfter)
})

await check('Exports download: SVG, PNG, DXF, CSV schedule, design file, STL, GLB; STEP is marked unsupported', async () => {
  const names = []
  for (const item of [/— SVG \(vector\)/, /— PNG \(200 dpi\)/, /— DXF \(R12\)/, /Component schedule — CSV/, /Design file — \.qfdesign\.json/, /3D mesh — STL/, /3D model — GLB/]) {
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.getByRole('menuitem', { name: item }).click()])
    names.push(d.suggestedFilename())
    if (d.suggestedFilename().endsWith('.dxf')) dxfExport = await d.path()
  }
  const exts = names.map((n) => n.split('.').pop())
  assert(['svg', 'png', 'dxf', 'csv', 'json', 'stl', 'glb'].every((e) => exts.includes(e)), 'missing exports: ' + names.join(', '))
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const step = page.getByRole('menuitem', { name: /STEP \/ IFC — not supported/ })
  assert((await step.getAttribute('aria-disabled')) === 'true' || (await step.getAttribute('data-disabled')) !== null, 'STEP entry should be disabled')
  await page.keyboard.press('Escape')
})

await check('DXF import adds the drawing on its own layer', async () => {
  assert(dxfExport, 'no DXF from the export check')
  await page.getByRole('button', { name: 'Import', exact: true }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('dialog').getByRole('button', { name: 'Choose a file' }).click()
  await (await chooser).setFiles(dxfExport.endsWith('.dxf') ? dxfExport : { name: 'plan.dxf', mimeType: 'application/dxf', buffer: fs.readFileSync(dxfExport) })
  await page.getByRole('dialog').getByText(/\d+ lines, \d+ polylines/).waitFor({ timeout: 5000 })
  await page.getByRole('button', { name: 'Import geometry' }).click()
  await toast('Imported')
  await page.getByRole('tab', { name: 'Layers' }).click()
  await page.getByText(/^DXF /).first().waitFor({ timeout: 5000 })
})

await check('Library editors save and close: template (then publish), component preset, material', async () => {
  await as('u-rohit')
  await page.goto(base + '/admin/studio/templates')
  await page.getByRole('button', { name: 'New template' }).click()
  await page.waitForURL(/\/admin\/studio\/templates\/tpl_[^/]+$/)
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('QA template 12 m')
  await page.getByRole('button', { name: 'Save template' }).click()
  await toast('Template saved')
  await page.getByRole('button', { name: 'Publish' }).click()
  await toast('Template published')
  await page.goto(base + '/admin/studio/components')
  await page.getByRole('button', { name: 'New component' }).click()
  await page.getByRole('dialog').getByRole('textbox', { name: 'Name', exact: true }).fill('QA column 250 deep')
  await page.getByRole('button', { name: 'Save component' }).click()
  await toast('Component saved')
  await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 5000 })
  await page.locator('main').getByText('QA column 250 deep').filter({ visible: true }).first().waitFor()
  await page.goto(base + '/admin/studio/materials')
  await page.getByRole('button', { name: 'New material' }).click()
  await page.getByRole('dialog').getByRole('textbox', { name: 'Name', exact: true }).fill('QA sheet 0.5 mm')
  await page.getByRole('button', { name: 'Save material' }).click()
  await toast('Material saved')
  await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 5000 })
  await page.locator('main').getByText('QA sheet 0.5 mm').filter({ visible: true }).first().waitFor()
})

await check('Existing admin pages still work', async () => {
  await as('u-rohit')
  for (const p of ['/admin', '/admin/quotations', '/admin/invoices', '/admin/clients', '/admin/projects', '/admin/documents']) {
    await page.goto(base + p)
    await page.locator('main h1').first().waitFor({ timeout: 15000 })
  }
  await page.locator('main').getByText(/\(Design Studio\)/).filter({ visible: true }).first().waitFor()
  await page.getByRole('link', { name: /in the Design Studio$/ }).filter({ visible: true }).first().click()
  await page.waitForURL(/\/admin\/studio\/projects\/[^?]+\?tab=deliverables$/)
})

console.log(results.join('\n'))
if (errors.length) console.log('Page errors:\n' + [...new Set(errors)].slice(0, 8).join('\n'))
await browser.close()
