import { beforeEach, describe, expect, it } from 'vitest'
import { useBusiness } from '@/store/business-store'
import { can, defaultStudioRole, studioRoleOf } from '../access'
import { commercialIndex, effectiveStatus, newOrder, orderLinesFor, orderTotals, releaseGate, revisionLabel, watermarkFor } from '../commerce'
import { createInvoiceFromOrder, createQuotationFromOrder } from '../commerce-actions'
import { defaultStructure, newModel } from '../model/defaults'
import { modelDb, revisionKey } from '../store/model-db'
import { summarize } from '../model/summary'
import { createStudioSeed, useStudio } from '../store/studio-store'
import type { Deliverable } from '../types'

const OWNER = 'u-rohit'
const DESIGNER = 'u-vikram'
const REVIEWER = 'u-sameer'
const SALES = 'u-neha'
const VIEWER = 'u-priya'
const CONTENT = 'u-anjali'

const studio = () => useStudio.getState()
const newProject = (actor = DESIGNER) =>
  studio().createProject({ title: 'Test shed', clientId: 'c01', category: 'sheds-warehouses', designerId: DESIGNER, reviewerId: REVIEWER, summary: summarize(newModel(defaultStructure())), materialIds: [] }, actor)

beforeEach(() => {
  useStudio.setState(createStudioSeed())
  useBusiness.getState().resetBusiness()
})

describe('studio roles and permissions', () => {
  it('maps business roles to studio roles', () => {
    expect(defaultStudioRole('owner')).toBe('studio_admin')
    expect(defaultStudioRole('projects')).toBe('designer')
    expect(defaultStudioRole('sales')).toBe('sales')
    expect(defaultStudioRole('accounts')).toBe('viewer')
    expect(defaultStudioRole('content')).toBe('none')
    const team = useBusiness.getState().team
    expect(studioRoleOf(team.find((m) => m.id === REVIEWER), studio().settings.access)).toBe('reviewer')
    expect(studioRoleOf(team.find((m) => m.id === 'u-karan'), {})).toBe('none')
  })
  it('enforces capabilities in store actions', () => {
    expect(can('designer', 'review.decide')).toBe(false)
    expect(can('reviewer', 'model.edit')).toBe(false)
    expect(can('sales', 'commerce.manage')).toBe(true)
    expect(can('viewer', 'deliverable.download')).toBe(false)
    expect(() => newProject(VIEWER)).toThrow(/does not allow/)
    expect(() => newProject(CONTENT)).toThrow(/does not allow/)
    expect(() => studio().updateSettings({ sacCode: '9983' }, DESIGNER)).toThrow(/does not allow/)
  })
  it('keeps at least one studio administrator', () => {
    expect(() => studio().setAccess(OWNER, 'designer', OWNER)).toThrow(/Studio Administrator/)
  })
})

describe('drawing projects and revisions', () => {
  it('numbers projects per financial year', () => {
    const p = newProject()
    expect(p.number).toMatch(/^QF\/DR\/\d{2}-\d{2}\/0003$/)
    expect(p.status).toBe('draft')
  })
  it('runs submit → review → approve with four-eyes review', async () => {
    const p = newProject()
    const model = newModel(defaultStructure())
    await modelDb.putSnapshot(revisionKey(p.id, 0), { model, savedAt: new Date().toISOString() })
    await expect(modelDb.putSnapshot(revisionKey(p.id, 0), { model, savedAt: '' })).rejects.toThrow(/cannot be overwritten/)
    const rev = studio().addRevision({ projectId: p.id, index: 0, description: 'First issue', notes: '', authorId: DESIGNER, createdAt: new Date().toISOString(), snapshotKey: revisionKey(p.id, 0), hash: 'h', summary: p.summary }, DESIGNER)
    expect(rev.label).toBe('A')
    expect(studio().projects.find((x) => x.id === p.id)!.status).toBe('awaiting_review')
    expect(() => studio().decideRevision(rev.id, 'approved', '', DESIGNER, { errors: 0, warnings: 0 })).toThrow(/does not allow/)
    expect(() => studio().decideRevision(rev.id, 'approved', '', REVIEWER, { errors: 2, warnings: 0 })).toThrow(/validation errors/)
    studio().decideRevision(rev.id, 'approved', 'Looks right', REVIEWER, { errors: 0, warnings: 1 })
    expect(studio().projects.find((x) => x.id === p.id)!.status).toBe('approved')
    expect(studio().reviews).toHaveLength(1)
  })
  it('stops authors approving their own revision', () => {
    const p = newProject(OWNER)
    const rev = studio().addRevision({ projectId: p.id, index: 0, description: '', notes: '', authorId: OWNER, createdAt: '', snapshotKey: 'k', hash: 'h', summary: p.summary }, OWNER)
    expect(() => studio().decideRevision(rev.id, 'approved', '', OWNER, { errors: 0, warnings: 0 })).toThrow(/cannot review their own/)
  })
  it('labels revisions by scheme', () => {
    expect([0, 1, 25, 26].map((i) => revisionLabel(i, 'letters'))).toEqual(['A', 'B', 'Z', 'AA'])
    expect(revisionLabel(2, 'numbers')).toBe('R2')
  })
})

describe('drawing charges reuse quotations, invoices and payments', () => {
  it('prices packages with revisions, rush and GST', () => {
    const pkg = studio().packages.find((p) => p.id === 'pkg-standard')!
    const lines = orderLinesFor(pkg, { extraRevisions: 2, rush: true })
    expect(lines.map((l) => l.qty * l.rate)).toEqual([15000, 5000, 5000])
    const totals = orderTotals({ lines, discountPct: 0, taxPct: 18 }, useBusiness.getState().clients.find((c) => c.id === 'c01'))
    expect(totals.taxable).toBe(25000)
    expect(totals.cgst + totals.sgst).toBe(4500)
    expect(totals.grandTotal).toBe(29500)
  })
  it('moves a project through quoted, awaiting payment and paid using business records', () => {
    const p = newProject()
    const rev = studio().addRevision({ projectId: p.id, index: 0, description: '', notes: '', authorId: DESIGNER, createdAt: '', snapshotKey: 'k', hash: 'h', summary: p.summary }, DESIGNER)
    studio().decideRevision(rev.id, 'approved', 'ok', REVIEWER, { errors: 0, warnings: 0 })
    const order = newOrder(studio().projects.find((x) => x.id === p.id)!, studio().packages.find((x) => x.id === 'pkg-concept')!, SALES)
    expect(() => studio().saveOrder(order, DESIGNER)).toThrow(/does not allow/)
    studio().saveOrder(order, SALES)
    expect(() => createQuotationFromOrder(order.id, SALES)).toThrow(/Approve the drawing proposal/)
    studio().approveOrder(order.id, SALES)
    const q = createQuotationFromOrder(order.id, SALES)
    expect(q.number).toMatch(/^QF\/Q\/\d{2}-\d{2}\/\d{4}$/)
    expect(useBusiness.getState().quotations.some((x) => x.id === q.id)).toBe(true)
    const status = () => {
      const cs = commercialIndex(studio().orders, useBusiness.getState())(p.id)
      return { s: effectiveStatus(studio().projects.find((x) => x.id === p.id)!, cs), cs }
    }
    expect(status().s).toBe('quoted')
    const inv = createInvoiceFromOrder(order.id, SALES)
    expect(useBusiness.getState().quotations.find((x) => x.id === q.id)!.invoiceId).toBe(inv.id)
    useBusiness.getState().markInvoiceSent(inv.id, SALES)
    expect(status().s).toBe('awaiting_payment')
    const gate1 = releaseGate(studio().revisions.filter((r) => r.projectId === p.id), status().cs, studio().settings.delivery)
    expect(gate1.ok).toBe(false)
    expect(watermarkFor(gate1, 'none', 'release')).toBe('preview')
    const total = status().cs.invoice!.totals.grandTotal
    useBusiness.getState().recordPayment({ invoiceId: inv.id, clientId: 'c01', amount: total, date: '2026-12-29', mode: 'UPI', reference: 'T1', note: '', recordedBy: 'u-priya' }, 'u-priya')
    expect(status().s).toBe('paid')
    const gate2 = releaseGate(studio().revisions.filter((r) => r.projectId === p.id), status().cs, studio().settings.delivery)
    expect(gate2.ok).toBe(true)
    expect(watermarkFor(gate2, 'none', 'release')).toBe('clean')
    expect(watermarkFor(gate2, 'none', 'preview')).toBe('preview')
  })
  it('blocks unwatermarked deliverables until paid, unless an administrator overrides with a reason', () => {
    const p = newProject()
    const d: Deliverable = { id: 'dl1', projectId: p.id, revisionLabel: 'A', title: 'Drawing set', files: [], watermark: 'clean', createdAt: '', createdBy: SALES, state: 'generated', allowDownload: true, downloads: [], notes: [] }
    expect(() => studio().addDeliverable(d, SALES)).toThrow(/approved revision and a paid invoice/)
    expect(() => studio().addDeliverable(d, SALES, 'Customer paid in cash at site')).toThrow(/does not allow/)
    expect(() => studio().addDeliverable(d, OWNER, 'short')).toThrow(/10 characters/)
    studio().addDeliverable(d, OWNER, 'Customer paid in cash at site office')
    expect(studio().deliverables[0]!.override?.by).toBe(OWNER)
    studio().addDeliverable({ ...d, id: 'dl2', watermark: 'preview' }, DESIGNER)
    expect(studio().deliverables).toHaveLength(2)
  })
})
