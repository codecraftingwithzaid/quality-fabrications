import type { Invoice, Quotation } from '@/data/types'
import { useBusiness } from '@/store/business-store'
import { orderLineItems } from './commerce'
import { useStudio } from './store/studio-store'

/**
 * Converts an approved drawing proposal into a normal quotation or invoice in the existing
 * Sales / Finance modules. Numbering, GST, sending, acceptance and payments all stay there.
 */
function context(orderId: string) {
  const studio = useStudio.getState()
  const order = studio.orders.find((o) => o.id === orderId)
  if (!order) throw new Error('Drawing order not found')
  if (order.status !== 'approved') throw new Error('Approve the drawing proposal first')
  const project = studio.projects.find((p) => p.id === order.projectId)
  if (!project) throw new Error('Drawing project not found')
  if (!useBusiness.getState().clients.some((c) => c.id === project.clientId)) throw new Error('The customer of this project no longer exists in Clients')
  return { studio, order, project }
}

export function createQuotationFromOrder(orderId: string, actorId: string): Quotation {
  const { studio, order, project } = context(orderId)
  if (order.quotationId && useBusiness.getState().quotations.some((q) => q.id === order.quotationId)) throw new Error('A quotation already exists for this order')
  studio.linkOrder(order.id, {}, actorId)
  const biz = useBusiness.getState()
  const q = biz.newQuotation({
    clientId: project.clientId,
    subject: `Engineering drawings — ${project.title} (${project.number})`,
    items: orderLineItems(order, studio.settings.sacCode),
    validUntil: order.validUntil,
    notes: [order.notes, `Drawing project ${project.number}. Drawings are conceptual and are released after payment.`].filter(Boolean).join('\n'),
    preparedBy: actorId,
  })
  biz.saveQuotation(q, actorId)
  studio.linkOrder(order.id, { quotationId: q.id }, actorId)
  studio.log('order', `Quotation ${q.number} raised for ${project.number}`, actorId, project.id, `/admin/quotations/${q.id}`)
  return q
}

export function createInvoiceFromOrder(orderId: string, actorId: string): Invoice {
  const { studio, order, project } = context(orderId)
  const biz = useBusiness.getState()
  const quotation = order.quotationId ? biz.quotations.find((q) => q.id === order.quotationId) : undefined
  if (order.invoiceId || quotation?.invoiceId) throw new Error('An invoice already exists for this order')
  studio.linkOrder(order.id, {}, actorId)
  if (quotation) {
    const id = biz.convertQuotationToInvoice(quotation.id, actorId)
    const inv = useBusiness.getState().invoices.find((i) => i.id === id)
    if (!inv) throw new Error('The invoice could not be created')
    studio.linkOrder(order.id, { invoiceId: inv.id }, actorId)
    studio.log('order', `Invoice ${inv.number} created from quotation ${quotation.number} for ${project.number}`, actorId, project.id, `/admin/invoices/${inv.id}`)
    return inv
  }
  const inv = biz.newInvoice({
    clientId: project.clientId,
    items: orderLineItems(order, studio.settings.sacCode),
    notes: `Engineering drawings for ${project.title} (${project.number}).`,
    projectId: project.businessProjectId,
  })
  biz.saveInvoice(inv, actorId)
  studio.linkOrder(order.id, { invoiceId: inv.id }, actorId)
  studio.log('order', `Invoice ${inv.number} created for ${project.number}`, actorId, project.id, `/admin/invoices/${inv.id}`)
  return inv
}
