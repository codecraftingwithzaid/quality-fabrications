import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createBusinessSeed, defaultPermissions, type BusinessSeed } from '@/data/seed/business'
import type {
  Activity,
  Attachment,
  Client,
  DocumentFile,
  Enquiry,
  Invoice,
  LeadSource,
  LeadStatus,
  ModuleKey,
  Payment,
  Permission,
  Project,
  ProjectHealth,
  Quotation,
  Role,
  TeamMember,
} from '@/data/types'
import { addDaysKey, dateKeyDaysFromToday, todayKey } from '@/lib/dates'
import { nextInvoiceNumber, nextQuotationNumber } from '@/lib/finance'
import { leadStatusMeta } from '@/lib/status'
import { uid } from '@/lib/utils'
import { useContent } from './content-store'
import { persistentStorage, STORE_KEYS } from './storage'

export interface NewEnquiryInput {
  name: string
  company: string
  phone: string
  email: string
  service: string
  location: string
  description: string
  budget?: string
  source: LeadSource
  attachments?: Attachment[]
  assigneeId?: string
  estimatedValue?: number
}

interface BusinessActions {
  addEnquiry: (input: NewEnquiryInput, actorId?: string) => Enquiry
  updateEnquiry: (id: string, patch: Partial<Enquiry>) => void
  setEnquiryStatus: (id: string, status: LeadStatus, actorId?: string, lostReason?: string) => void
  addEnquiryNote: (id: string, body: string, authorId: string) => void
  deleteEnquiry: (id: string) => void
  convertEnquiryToClient: (id: string, actorId: string, extra?: Partial<Client>) => string
  addClient: (input: Omit<Client, 'id' | 'code' | 'createdAt' | 'notes' | 'status'> & Partial<Pick<Client, 'status'>>, actorId: string) => Client
  updateClient: (id: string, patch: Partial<Client>) => void
  addClientNote: (id: string, body: string, authorId: string) => void
  newQuotation: (seed: Partial<Quotation>) => Quotation
  saveQuotation: (q: Quotation, actorId: string) => void
  setQuotationStatus: (id: string, status: 'sent' | 'accepted' | 'declined', actorId: string) => void
  deleteQuotation: (id: string) => void
  convertQuotationToInvoice: (id: string, actorId: string) => string | undefined
  newInvoice: (seed: Partial<Invoice>) => Invoice
  saveInvoice: (inv: Invoice, actorId: string) => void
  markInvoiceSent: (id: string, actorId: string) => void
  deleteInvoice: (id: string) => void
  recordPayment: (input: Omit<Payment, 'id' | 'createdAt'>, actorId: string) => void
  deletePayment: (id: string) => void
  saveProject: (p: Project, actorId: string) => void
  advanceProject: (id: string, actorId: string) => void
  setProjectHealth: (id: string, health: ProjectHealth) => void
  addDocuments: (docs: Omit<DocumentFile, 'id'>[]) => void
  removeDocument: (id: string) => void
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  inviteMember: (input: Pick<TeamMember, 'name' | 'email' | 'phone' | 'role' | 'title'>, actorId: string) => void
  updateMember: (id: string, patch: Partial<TeamMember>) => void
  removeMember: (id: string) => void
  togglePermission: (role: Role, module: ModuleKey, permission: Permission) => void
  resetPermissions: () => void
  resetBusiness: () => void
}

type BusinessState = BusinessSeed & BusinessActions

const now = () => new Date().toISOString()

function nextEnquiryRef(list: Enquiry[]) {
  const max = list.reduce((m, e) => Math.max(m, Number(e.ref.replace(/\D/g, '')) || 0), 1200)
  return `QF-ENQ-${max + 1}`
}

export const useBusiness = create<BusinessState>()(
  persist(
    (set, get) => {
      const log = (type: Activity['type'], message: string, actorId?: string, link?: string) =>
        set((s) => ({ activities: [{ id: uid('act'), type, message, actorId, link, at: now() }, ...s.activities].slice(0, 200) }))

      return {
        ...createBusinessSeed(),

        addEnquiry: (input, actorId) => {
          const enquiry: Enquiry = {
            id: uid('enq'),
            ref: nextEnquiryRef(get().enquiries),
            ...input,
            attachments: input.attachments ?? [],
            status: 'new',
            createdAt: now(),
            updatedAt: now(),
            notes: [],
          }
          set((s) => ({
            enquiries: [...s.enquiries, enquiry],
            notifications: [
              { id: uid('ntf'), kind: 'enquiry', title: input.source === 'Quote request' || input.source === 'Website form' ? 'New website enquiry' : 'New enquiry', body: `${enquiry.company || enquiry.name} — ${enquiry.service}`, at: now(), read: false, link: `/admin/enquiries/${enquiry.id}` },
              ...s.notifications,
            ],
          }))
          log('enquiry', `New enquiry ${enquiry.ref} from ${enquiry.company || enquiry.name} (${enquiry.source})`, actorId, `/admin/enquiries/${enquiry.id}`)
          return enquiry
        },

        updateEnquiry: (id, patch) => set((s) => ({ enquiries: s.enquiries.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: now() } : e)) })),

        setEnquiryStatus: (id, status, actorId, lostReason) => {
          const e = get().enquiries.find((x) => x.id === id)
          if (!e || e.status === status) return
          get().updateEnquiry(id, { status, lostReason: status === 'lost' ? lostReason ?? e.lostReason : undefined })
          log('status', `${e.ref} moved to ${leadStatusMeta[status].label}`, actorId, `/admin/enquiries/${id}`)
        },

        addEnquiryNote: (id, body, authorId) => {
          set((s) => ({ enquiries: s.enquiries.map((e) => (e.id === id ? { ...e, notes: [{ id: uid('note'), body, authorId, createdAt: now() }, ...e.notes], updatedAt: now() } : e)) }))
          const e = get().enquiries.find((x) => x.id === id)
          log('note', `Note added to ${e?.ref}`, authorId, `/admin/enquiries/${id}`)
        },

        deleteEnquiry: (id) => set((s) => ({ enquiries: s.enquiries.filter((e) => e.id !== id) })),

        convertEnquiryToClient: (id, actorId, extra) => {
          const e = get().enquiries.find((x) => x.id === id)
          if (!e) return ''
          if (e.clientId) return e.clientId
          const client = get().addClient(
            {
              company: e.company || e.name,
              contactName: e.name,
              designation: '',
              phone: e.phone,
              email: e.email,
              gstin: '',
              pan: '',
              industry: '',
              website: '',
              billing: { line1: '', city: e.location, state: 'Madhya Pradesh', stateCode: '23', pincode: '' },
              shipping: { line1: '', city: e.location, state: 'Madhya Pradesh', stateCode: '23', pincode: '' },
              enquiryId: e.id,
              ...extra,
            },
            actorId,
          )
          get().updateEnquiry(id, { clientId: client.id })
          return client.id
        },

        addClient: (input, actorId) => {
          const max = get().clients.reduce((m, c) => Math.max(m, Number(c.code.replace(/\D/g, '')) || 0), 1040)
          const client: Client = { status: 'active', ...input, id: uid('cl'), code: `CL-${max + 1}`, createdAt: now(), notes: [] }
          set((s) => ({ clients: [...s.clients, client] }))
          log('client', `Client ${client.company} added`, actorId, `/admin/clients/${client.id}`)
          return client
        },

        updateClient: (id, patch) => set((s) => ({ clients: s.clients.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),

        addClientNote: (id, body, authorId) => set((s) => ({ clients: s.clients.map((c) => (c.id === id ? { ...c, notes: [{ id: uid('note'), body, authorId, createdAt: now() }, ...c.notes] } : c)) })),

        newQuotation: (seed) => {
          const company = useContent.getState().company
          const date = todayKey()
          return {
            id: uid('quo'),
            number: nextQuotationNumber(get().quotations, company.quotationPrefix),
            revision: 1,
            clientId: '',
            subject: '',
            date,
            validUntil: addDaysKey(date, company.defaultValidityDays),
            status: 'draft',
            items: [{ id: uid('li'), description: '', specification: '', hsn: '7308', qty: 1, unit: 'MT', rate: 0, discountPct: 0, taxPct: 18 }],
            transport: 0,
            transportTaxPct: 18,
            charges: [],
            terms: company.quotationTerms,
            notes: '',
            preparedBy: 'u-rohit',
            createdAt: now(),
            updatedAt: now(),
            ...seed,
          }
        },

        saveQuotation: (q, actorId) => {
          const exists = get().quotations.some((x) => x.id === q.id)
          set((s) => ({ quotations: exists ? s.quotations.map((x) => (x.id === q.id ? { ...q, updatedAt: now() } : x)) : [...s.quotations, { ...q, updatedAt: now() }] }))
          if (!exists) log('quotation', `Quotation ${q.number} created`, actorId, `/admin/quotations/${q.id}`)
          if (q.enquiryId) {
            const e = get().enquiries.find((x) => x.id === q.enquiryId)
            if (e && !e.clientId && q.clientId) get().updateEnquiry(e.id, { clientId: q.clientId })
          }
        },

        setQuotationStatus: (id, status, actorId) => {
          const q = get().quotations.find((x) => x.id === id)
          if (!q) return
          const stamp = now()
          set((s) => ({
            quotations: s.quotations.map((x) =>
              x.id === id ? { ...x, status, updatedAt: stamp, sentAt: status === 'sent' ? stamp : x.sentAt, acceptedAt: status === 'accepted' ? stamp : x.acceptedAt, declinedAt: status === 'declined' ? stamp : x.declinedAt } : x,
            ),
          }))
          const client = get().clients.find((c) => c.id === q.clientId)
          const verb = status === 'sent' ? 'marked as sent to' : status === 'accepted' ? 'accepted by' : 'declined by'
          log('quotation', `Quotation ${q.number} ${verb} ${client?.company ?? 'client'}`, actorId, `/admin/quotations/${id}`)
          if (q.enquiryId) {
            const next: LeadStatus | undefined = status === 'sent' ? 'quoted' : status === 'accepted' ? 'won' : undefined
            const e = get().enquiries.find((x) => x.id === q.enquiryId)
            if (next && e && e.status !== 'won') get().setEnquiryStatus(e.id, next, actorId)
          }
        },

        deleteQuotation: (id) => set((s) => ({ quotations: s.quotations.filter((q) => q.id !== id) })),

        convertQuotationToInvoice: (id, actorId) => {
          const q = get().quotations.find((x) => x.id === id)
          if (!q) return undefined
          if (q.invoiceId) return q.invoiceId
          const inv = get().newInvoice({
            clientId: q.clientId,
            quotationId: q.id,
            items: q.items.map((it) => ({ ...it, id: uid('li') })),
            transport: q.transport,
            transportTaxPct: q.transportTaxPct,
            charges: q.charges.map((c) => ({ ...c, id: uid('ch') })),
            notes: `Against quotation ${q.number}.`,
            projectId: get().projects.find((p) => p.quotationId === q.id)?.id,
          })
          set((s) => ({ invoices: [...s.invoices, inv], quotations: s.quotations.map((x) => (x.id === id ? { ...x, status: 'accepted', acceptedAt: x.acceptedAt ?? now(), invoiceId: inv.id } : x)) }))
          log('invoice', `Draft invoice ${inv.number} created from ${q.number}`, actorId, `/admin/invoices/${inv.id}`)
          return inv.id
        },

        newInvoice: (seed) => {
          const company = useContent.getState().company
          const issueDate = todayKey()
          return {
            id: uid('inv'),
            number: nextInvoiceNumber(get().invoices, company.invoicePrefix),
            clientId: '',
            poNumber: '',
            issueDate,
            dueDate: addDaysKey(issueDate, company.defaultPaymentDays),
            status: 'draft',
            items: [{ id: uid('li'), description: '', specification: '', hsn: '7308', qty: 1, unit: 'MT', rate: 0, discountPct: 0, taxPct: 18 }],
            transport: 0,
            transportTaxPct: 18,
            charges: [],
            terms: company.invoiceTerms,
            notes: '',
            createdAt: now(),
            updatedAt: now(),
            ...seed,
          }
        },

        saveInvoice: (inv, actorId) => {
          const exists = get().invoices.some((x) => x.id === inv.id)
          set((s) => ({ invoices: exists ? s.invoices.map((x) => (x.id === inv.id ? { ...inv, updatedAt: now() } : x)) : [...s.invoices, { ...inv, updatedAt: now() }] }))
          if (!exists) log('invoice', `Invoice ${inv.number} created`, actorId, `/admin/invoices/${inv.id}`)
        },

        markInvoiceSent: (id, actorId) => {
          const inv = get().invoices.find((x) => x.id === id)
          if (!inv) return
          set((s) => ({ invoices: s.invoices.map((x) => (x.id === id ? { ...x, status: 'sent', sentAt: now(), updatedAt: now() } : x)) }))
          log('invoice', `Invoice ${inv.number} issued`, actorId, `/admin/invoices/${id}`)
        },

        deleteInvoice: (id) =>
          set((s) => ({ invoices: s.invoices.filter((i) => i.id !== id), quotations: s.quotations.map((q) => (q.invoiceId === id ? { ...q, invoiceId: undefined } : q)) })),

        recordPayment: (input, actorId) => {
          const payment: Payment = { ...input, id: uid('pay'), createdAt: now() }
          const client = get().clients.find((c) => c.id === input.clientId)
          set((s) => ({
            payments: [...s.payments, payment],
            notifications: [{ id: uid('ntf'), kind: 'payment', title: 'Payment recorded', body: `${client?.company ?? 'Client'} — ₹${input.amount.toLocaleString('en-IN')} by ${input.mode}`, at: now(), read: true, link: `/admin/invoices/${input.invoiceId}` }, ...s.notifications],
          }))
          log('payment', `Payment of ₹${input.amount.toLocaleString('en-IN')} recorded from ${client?.company ?? 'client'}`, actorId, `/admin/invoices/${input.invoiceId}`)
        },

        deletePayment: (id) => set((s) => ({ payments: s.payments.filter((p) => p.id !== id) })),

        saveProject: (p, actorId) => {
          const exists = get().projects.some((x) => x.id === p.id)
          set((s) => ({ projects: exists ? s.projects.map((x) => (x.id === p.id ? { ...p, updatedAt: now() } : x)) : [...s.projects, { ...p, updatedAt: now() }] }))
          if (!exists) log('project', `Project ${p.name} created`, actorId, `/admin/projects/${p.id}`)
        },

        advanceProject: (id, actorId) => {
          const p = get().projects.find((x) => x.id === id)
          if (!p || p.stage >= 7) return
          const today = todayKey()
          const stages = p.stages.map((st, i) => (i === p.stage ? { ...st, completedAt: today } : st))
          const stage = p.stage + 1
          if (stage === 7) stages[7] = { ...stages[7]!, completedAt: today }
          set((s) => ({ projects: s.projects.map((x) => (x.id === id ? { ...x, stages, stage, health: stage === 7 ? 'on_track' : x.health, updatedAt: now() } : x)) }))
          log('project', `${p.name} moved to ${['Requirement Confirmation', 'Design & Planning', 'Material Procurement', 'Fabrication', 'Quality Inspection', 'Dispatch', 'Delivery', 'Completed'][stage]}`, actorId, `/admin/projects/${id}`)
        },

        setProjectHealth: (id, health) => set((s) => ({ projects: s.projects.map((x) => (x.id === id ? { ...x, health, updatedAt: now() } : x)) })),

        addDocuments: (docs) => {
          set((s) => ({ documents: [...docs.map((d) => ({ ...d, id: uid('doc') })), ...s.documents] }))
          log('document', docs.length === 1 ? `${docs[0]!.name} uploaded` : `${docs.length} documents uploaded`, docs[0]?.uploadedBy, '/admin/documents')
        },

        removeDocument: (id) => set((s) => ({ documents: s.documents.filter((d) => d.id !== id) })),

        markNotificationRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
        markAllNotificationsRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),

        inviteMember: (input, actorId) => {
          set((s) => ({ team: [...s.team, { ...input, id: uid('u'), status: 'invited', joinedAt: dateKeyDaysFromToday(0) }] }))
          log('team', `${input.name} invited`, actorId, '/admin/team')
        },
        updateMember: (id, patch) => set((s) => ({ team: s.team.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
        removeMember: (id) => set((s) => ({ team: s.team.filter((m) => m.id !== id) })),

        togglePermission: (role, module, permission) =>
          set((s) => {
            const current = s.permissions[role][module]
            let next = current.includes(permission) ? current.filter((p) => p !== permission) : [...current, permission]
            // Any write permission implies view; removing view removes everything.
            if (permission !== 'view' && next.includes(permission) && !next.includes('view')) next = ['view', ...next]
            if (permission === 'view' && !next.includes('view')) next = []
            return { permissions: { ...s.permissions, [role]: { ...s.permissions[role], [module]: next } } }
          }),
        resetPermissions: () => set({ permissions: defaultPermissions() }),

        resetBusiness: () => set(createBusinessSeed()),
      }
    },
    { name: STORE_KEYS.business, version: 1, storage: persistentStorage, migrate: () => createBusinessSeed() as BusinessState },
  ),
)

