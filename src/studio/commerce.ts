import type { Client, Invoice, LineItem, Payment, Quotation } from '@/data/types'
import { addDaysKey, todayKey } from '@/lib/dates'
import { buildInvoiceRows, computeTotals, isInterstate, quotationStatus, type InvoiceRow, type QuotationDisplayStatus, type Totals } from '@/lib/finance'
import type { StatusMeta } from '@/lib/status'
import { round2, uid } from '@/lib/utils'
import type { DrawingOrder, DrawingPackage, DrawingProject, EffectiveStatus, OrderLine, Revision, StudioSettings, WatermarkMode } from './types'

/* ---------------------------------------------------------------- Pricing */
/** Order lines for a package. Rush is a percentage of the package and revision lines. */
export function orderLinesFor(pkg: DrawingPackage, opts: { extraRevisions: number; rush: boolean; customPrice?: number; customLabel?: string }): OrderLine[] {
  const base = pkg.pricing.mode === 'fixed' ? pkg.pricing.price : Math.max(0, opts.customPrice ?? 0)
  const lines: OrderLine[] = [{ id: uid('ol'), kind: 'package', label: `${pkg.name} drawing package`, description: opts.customLabel || pkg.contents.join('; '), qty: 1, rate: base }]
  const extra = Math.max(0, Math.round(opts.extraRevisions))
  if (extra > 0) lines.push({ id: uid('ol'), kind: 'revision', label: 'Additional drawing revisions', description: `Beyond the ${pkg.includedRevisions} included`, qty: extra, rate: pkg.pricing.revisionCharge })
  if (opts.rush && pkg.pricing.rushPct > 0) {
    const sub = lines.reduce((t, l) => t + l.qty * l.rate, 0)
    lines.push({ id: uid('ol'), kind: 'rush', label: 'Priority turnaround', description: `${pkg.pricing.rushPct}% rush charge`, qty: 1, rate: round2((sub * pkg.pricing.rushPct) / 100) })
  }
  return lines
}

export function orderLineItems(order: Pick<DrawingOrder, 'lines' | 'discountPct' | 'taxPct'>, sac: string): LineItem[] {
  return order.lines.map((l) => ({ id: uid('li'), description: l.label, specification: l.description, hsn: sac, qty: l.qty, unit: l.kind === 'revision' ? 'Nos' : 'Job', rate: l.rate, discountPct: order.discountPct, taxPct: order.taxPct }))
}

/** Same totals engine as quotations and invoices (GST split by the client's state). */
export function orderTotals(order: Pick<DrawingOrder, 'lines' | 'discountPct' | 'taxPct'>, client?: Pick<Client, 'billing'>): Totals {
  return computeTotals({ items: orderLineItems(order, ''), transport: 0, transportTaxPct: 0, charges: [] }, isInterstate(client))
}

export function newOrder(project: DrawingProject, pkg: DrawingPackage, actorId: string, opts: { extraRevisions?: number; rush?: boolean; customPrice?: number; discountPct?: number } = {}): DrawingOrder {
  const now = new Date().toISOString()
  return {
    id: uid('ord'),
    projectId: project.id,
    packageId: pkg.id,
    packageName: pkg.name,
    lines: orderLinesFor(pkg, { extraRevisions: opts.extraRevisions ?? 0, rush: !!opts.rush, customPrice: opts.customPrice }),
    extraRevisions: opts.extraRevisions ?? 0,
    rush: !!opts.rush,
    discountPct: opts.discountPct ?? 0,
    taxPct: pkg.pricing.taxPct,
    validUntil: addDaysKey(todayKey(), pkg.pricing.validityDays),
    notes: '',
    status: 'draft',
    createdAt: now,
    createdBy: actorId,
    updatedAt: now,
  }
}

/* ------------------------------------------------------ Commercial state */
export interface CommercialState {
  order?: DrawingOrder
  quotation?: Quotation
  quotationStatus?: QuotationDisplayStatus
  invoice?: InvoiceRow
  paid: boolean
  paidAmount: number
  balance: number
}

export interface BusinessSlice {
  quotations: Quotation[]
  invoices: Invoice[]
  clients: Client[]
  payments: Payment[]
}

/** Read-time view of a project's order, quotation, invoice and payments. Nothing here is stored. */
export function commercialIndex(orders: DrawingOrder[], biz: BusinessSlice) {
  const rows = new Map(buildInvoiceRows(biz.invoices, biz.clients, biz.payments).map((r) => [r.invoice.id, r]))
  const quotes = new Map(biz.quotations.map((q) => [q.id, q]))
  const today = todayKey()
  const byProject = new Map<string, CommercialState>()
  const sorted = [...orders].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  for (const order of sorted) {
    if (order.status === 'cancelled') continue
    const quotation = order.quotationId ? quotes.get(order.quotationId) : undefined
    const invoiceId = order.invoiceId ?? quotation?.invoiceId
    const invoice = invoiceId ? rows.get(invoiceId) : undefined
    byProject.set(order.projectId, {
      order,
      quotation,
      quotationStatus: quotation ? quotationStatus(quotation, today) : undefined,
      invoice,
      paid: invoice?.status === 'paid',
      paidAmount: invoice?.paid ?? 0,
      balance: invoice?.balance ?? 0,
    })
  }
  return (projectId: string): CommercialState => byProject.get(projectId) ?? { paid: false, paidAmount: 0, balance: 0 }
}

/** Lifecycle status shown everywhere (lists, counters, overview). Commercial states are derived. */
export function effectiveStatus(project: Pick<DrawingProject, 'status'>, cs: CommercialState): EffectiveStatus {
  if (project.status !== 'approved') return project.status
  if (cs.invoice) {
    if (cs.invoice.status === 'paid') return 'paid'
    if (cs.invoice.status !== 'draft') return 'awaiting_payment'
  }
  if (cs.quotation && cs.quotationStatus !== 'declined' && cs.quotationStatus !== 'expired') return 'quoted'
  return 'approved'
}

export const STATUS_META: Record<EffectiveStatus, StatusMeta> = {
  draft: { label: 'Draft', tone: 'muted', hint: 'Created, design not started' },
  in_progress: { label: 'In Progress', tone: 'info', hint: 'Design being edited' },
  awaiting_review: { label: 'Awaiting Review', tone: 'warning', hint: 'Revision submitted to a reviewer' },
  changes_requested: { label: 'Changes Requested', tone: 'danger', hint: 'Reviewer asked for changes' },
  approved: { label: 'Approved', tone: 'success', hint: 'Revision approved internally (not a structural certification)' },
  quoted: { label: 'Quoted', tone: 'accent', hint: 'A quotation for the drawing package is open' },
  awaiting_payment: { label: 'Awaiting Payment', tone: 'warning', hint: 'Invoice issued, balance outstanding' },
  paid: { label: 'Paid', tone: 'success', hint: 'Drawing invoice fully paid' },
  delivered: { label: 'Delivered', tone: 'neutral', hint: 'Deliverables released to the customer' },
  archived: { label: 'Archived', tone: 'muted', hint: 'Closed and read-only' },
}

/* ---------------------------------------------------------- Release gate */
export interface ReleaseGate {
  ok: boolean
  approved?: Revision
  reasons: string[]
}
/** Deliverables are released only for an approved revision and a paid invoice (configurable). */
export function releaseGate(revisions: Revision[], cs: CommercialState, settings: StudioSettings['delivery']): ReleaseGate {
  const approved = [...revisions].filter((r) => r.status === 'approved').sort((a, b) => b.index - a.index)[0]
  const reasons: string[] = []
  if (settings.requireApproval && !approved) reasons.push('No approved revision yet.')
  if (settings.requirePayment && !cs.paid) reasons.push(cs.invoice ? `Invoice ${cs.invoice.invoice.number} is not fully paid (balance ${Math.round(cs.balance).toLocaleString('en-IN')}).` : 'No paid drawing invoice.')
  return { ok: reasons.length === 0, approved, reasons }
}

export function watermarkFor(gate: ReleaseGate, policy: StudioSettings['watermark']['paidPolicy'], purpose: 'preview' | 'release'): WatermarkMode {
  if (purpose === 'preview' || !gate.ok) return 'preview'
  return policy === 'none' ? 'clean' : policy === 'company' ? 'company' : 'preview'
}

export function revisionLabel(index: number, scheme: StudioSettings['revisionScheme']) {
  if (scheme === 'numbers') return `R${index}`
  let n = index
  let s = ''
  do {
    s = String.fromCharCode(65 + (n % 26)) + s
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return s
}
