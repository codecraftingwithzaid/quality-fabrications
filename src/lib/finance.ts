import type { Client, CommercialDoc, Invoice, LineItem, Payment, Quotation } from '@/data/types'
import { financialYear, todayKey } from './dates'
import { round2, sum } from './utils'

/** GST state code of the supplier (Madhya Pradesh). Intra-state → CGST + SGST, otherwise IGST. */
export const SUPPLIER_STATE_CODE = '23'

export const UNITS = ['Nos', 'Kg', 'MT', 'Sq.m', 'Rmt', 'Set', 'Lot', 'Job'] as const
export const GST_RATES = [0, 5, 12, 18, 28] as const

export function lineAmounts(item: LineItem) {
  const gross = round2(item.qty * item.rate)
  const discount = round2((gross * item.discountPct) / 100)
  const taxable = round2(gross - discount)
  const tax = round2((taxable * item.taxPct) / 100)
  return { gross, discount, taxable, tax, total: round2(taxable + tax) }
}

export interface Totals {
  subtotal: number
  discount: number
  taxable: number
  charges: number
  taxGroups: { rate: number; taxable: number; tax: number }[]
  cgst: number
  sgst: number
  igst: number
  tax: number
  roundOff: number
  grandTotal: number
  interstate: boolean
}

export function isInterstate(client?: Pick<Client, 'billing'> | null) {
  return !!client && client.billing.stateCode !== SUPPLIER_STATE_CODE
}

export function computeTotals(doc: CommercialDoc, interstate: boolean): Totals {
  const lines = doc.items.map(lineAmounts)
  const groups = new Map<number, { taxable: number; tax: number }>()
  const add = (rate: number, taxable: number) => {
    const g = groups.get(rate) ?? { taxable: 0, tax: 0 }
    g.taxable = round2(g.taxable + taxable)
    g.tax = round2(g.tax + (taxable * rate) / 100)
    groups.set(rate, g)
  }
  doc.items.forEach((item, i) => add(item.taxPct, lines[i]!.taxable))
  if (doc.transport) add(doc.transportTaxPct, doc.transport)
  doc.charges.forEach((c) => c.amount && add(c.taxPct, c.amount))

  const subtotal = round2(sum(lines, (l) => l.gross))
  const discount = round2(sum(lines, (l) => l.discount))
  const charges = round2(doc.transport + sum(doc.charges, (c) => c.amount))
  const taxable = round2(subtotal - discount + charges)
  const taxGroups = [...groups.entries()].map(([rate, g]) => ({ rate, ...g })).sort((a, b) => a.rate - b.rate)
  const tax = round2(sum(taxGroups, (g) => g.tax))
  const exact = round2(taxable + tax)
  const grandTotal = Math.round(exact)
  return {
    subtotal,
    discount,
    taxable,
    charges,
    taxGroups,
    cgst: interstate ? 0 : round2(tax / 2),
    sgst: interstate ? 0 : round2(tax / 2),
    igst: interstate ? tax : 0,
    tax,
    roundOff: round2(grandTotal - exact),
    grandTotal,
    interstate,
  }
}

/* ------------------------------------------------------------ Numbering */

function nextSequence(existing: string[], prefix: string) {
  const fy = financialYear()
  const stem = `${prefix}/${fy}/`
  const max = existing.filter((n) => n.startsWith(stem)).reduce((m, n) => Math.max(m, Number(n.slice(stem.length)) || 0), 0)
  return `${stem}${String(max + 1).padStart(4, '0')}`
}

export const nextQuotationNumber = (all: Quotation[], prefix = 'QF/Q') => nextSequence(all.map((q) => q.number), prefix)
export const nextInvoiceNumber = (all: Invoice[], prefix = 'QF/INV') => nextSequence(all.map((i) => i.number), prefix)

/* ------------------------------------------------------- Computed statuses */

export type QuotationDisplayStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'expired' | 'invoiced'

/** Expired is derived from the validity date at read time; it is never stored. */
export function quotationStatus(q: Quotation, today = todayKey()): QuotationDisplayStatus {
  if (q.status === 'accepted') return q.invoiceId ? 'invoiced' : 'accepted'
  if (q.status === 'sent' && q.validUntil < today) return 'expired'
  return q.status
}

export type InvoiceDisplayStatus = 'draft' | 'sent' | 'partial' | 'paid' | 'overdue'

export function invoicePaid(invoiceId: string, payments: Payment[]) {
  return round2(sum(payments.filter((p) => p.invoiceId === invoiceId), (p) => p.amount))
}

/** Paid / Partially paid / Overdue are derived from payments and the due date at read time. */
export function invoiceStatus(inv: Invoice, total: number, paid: number, today = todayKey()): InvoiceDisplayStatus {
  if (inv.status === 'draft') return 'draft'
  if (paid >= total - 0.5) return 'paid'
  if (inv.dueDate < today) return 'overdue'
  if (paid > 0) return 'partial'
  return 'sent'
}

export interface InvoiceRow {
  invoice: Invoice
  client?: Client
  totals: Totals
  paid: number
  balance: number
  status: InvoiceDisplayStatus
}

export function buildInvoiceRows(invoices: Invoice[], clients: Client[], payments: Payment[]): InvoiceRow[] {
  const byId = new Map(clients.map((c) => [c.id, c]))
  const today = todayKey()
  return invoices.map((invoice) => {
    const client = byId.get(invoice.clientId)
    const totals = computeTotals(invoice, isInterstate(client))
    const paid = invoicePaid(invoice.id, payments)
    return {
      invoice,
      client,
      totals,
      paid,
      balance: invoice.status === 'draft' ? 0 : Math.max(0, round2(totals.grandTotal - paid)),
      status: invoiceStatus(invoice, totals.grandTotal, paid, today),
    }
  })
}

export interface QuotationRow {
  quotation: Quotation
  client?: Client
  totals: Totals
  status: QuotationDisplayStatus
}

export function buildQuotationRows(quotations: Quotation[], clients: Client[]): QuotationRow[] {
  const byId = new Map(clients.map((c) => [c.id, c]))
  const today = todayKey()
  return quotations.map((quotation) => {
    const client = byId.get(quotation.clientId)
    return { quotation, client, totals: computeTotals(quotation, isInterstate(client)), status: quotationStatus(quotation, today) }
  })
}
