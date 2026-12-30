import type { Enquiry, Invoice, LeadStatus, Payment, Project, Quotation } from '@/data/types'
import { addDaysKey, diffDays, formatDate, inRange, type DateRange } from '@/lib/dates'
import type { InvoiceRow, QuotationRow } from '@/lib/finance'
import { sum } from '@/lib/utils'

export interface Bucket {
  key: string
  label: string
  from: string
  to: string
}

/** Daily buckets up to a month, weekly up to ~4 months, monthly beyond. */
export function makeBuckets(range: DateRange, dailyMax = 31): Bucket[] {
  const days = diffDays(range.to, range.from) + 1
  const out: Bucket[] = []
  if (days <= dailyMax) {
    for (let k = range.from; k <= range.to; k = addDaysKey(k, 1)) out.push({ key: k, label: formatDate(k, 'short'), from: k, to: k })
  } else if (days <= 124) {
    for (let k = range.from; k <= range.to; k = addDaysKey(k, 7)) {
      const end = addDaysKey(k, 6) > range.to ? range.to : addDaysKey(k, 6)
      out.push({ key: k, label: formatDate(k, 'short'), from: k, to: end })
    }
  } else {
    let k = range.from
    while (k <= range.to) {
      const [y, m] = k.split('-').map(Number)
      const next = `${m === 12 ? y! + 1 : y}-${String(m === 12 ? 1 : m! + 1).padStart(2, '0')}-01`
      const end = addDaysKey(next, -1) > range.to ? range.to : addDaysKey(next, -1)
      out.push({ key: k, label: formatDate(k, 'month'), from: k, to: end })
      k = next
    }
  }
  return out
}

export const QUALIFIED: LeadStatus[] = ['discussion', 'quoted', 'negotiation', 'won']
export const OPEN_LEAD: LeadStatus[] = ['new', 'contacted', 'discussion', 'quoted', 'negotiation']

export function enquiryTrend(enquiries: Enquiry[], range: DateRange) {
  return makeBuckets(range, 14).map((b) => {
    const within = enquiries.filter((e) => inRange(e.createdAt, { from: b.from, to: b.to }))
    return { label: b.label, enquiries: within.length, qualified: within.filter((e) => QUALIFIED.includes(e.status)).length }
  })
}

export function revenueTrend(invoiceRows: InvoiceRow[], payments: Payment[], range: DateRange) {
  return makeBuckets(range, 14).map((b) => {
    const r = { from: b.from, to: b.to }
    return {
      label: b.label,
      invoiced: sum(invoiceRows.filter((x) => x.invoice.status !== 'draft' && inRange(x.invoice.issueDate, r)), (x) => x.totals.grandTotal),
      collected: sum(payments.filter((p) => inRange(p.date, r)), (p) => p.amount),
    }
  })
}

export function activeClientIds(range: DateRange, data: { enquiries: Enquiry[]; quotations: Quotation[]; invoices: Invoice[]; payments: Payment[]; projects: Project[] }) {
  const ids = new Set<string>()
  data.enquiries.forEach((e) => e.clientId && inRange(e.createdAt, range) && ids.add(e.clientId))
  data.quotations.forEach((q) => inRange(q.date, range) && ids.add(q.clientId))
  data.invoices.forEach((i) => i.status !== 'draft' && inRange(i.issueDate, range) && ids.add(i.clientId))
  data.payments.forEach((p) => inRange(p.date, range) && ids.add(p.clientId))
  data.projects.forEach((p) => {
    const ended = p.stage >= 7 ? p.stages[7]?.completedAt ?? p.expectedCompletion : undefined
    if (p.startDate <= range.to && (!ended || ended >= range.from)) ids.add(p.clientId)
  })
  return ids
}

export function conversion(enquiries: Enquiry[], rows: QuotationRow[], range: DateRange) {
  const received = enquiries.filter((e) => inRange(e.createdAt, range)).length
  const sent = rows.filter((r) => r.quotation.sentAt && inRange(r.quotation.sentAt, range))
  const accepted = rows.filter((r) => r.quotation.acceptedAt && inRange(r.quotation.acceptedAt, range))
  const declined = rows.filter((r) => r.quotation.declinedAt && inRange(r.quotation.declinedAt, range))
  const decided = accepted.length + declined.length
  return {
    received,
    sent: sent.length,
    sentValue: sum(sent, (r) => r.totals.grandTotal),
    accepted: accepted.length,
    acceptedValue: sum(accepted, (r) => r.totals.grandTotal),
    winRate: decided ? (accepted.length / decided) * 100 : null,
  }
}

export function bySource(enquiries: Enquiry[], range: DateRange) {
  const map = new Map<string, number>()
  enquiries.filter((e) => inRange(e.createdAt, range)).forEach((e) => map.set(e.source, (map.get(e.source) ?? 0) + 1))
  return [...map.entries()].map(([source, count]) => ({ source, count })).sort((a, b) => b.count - a.count)
}

