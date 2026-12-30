/** Domain model shared by the public website and the admin panel. */

/** A photo key from `lib/photos.ts` (stock renditions) or a data:/blob:/https URL. */
export type MediaSrc = string

export interface KeyValue {
  label: string
  value: string
}

/* ------------------------------------------------------------------ Website */

export interface Service {
  id: string
  slug: string
  title: string
  shortTitle: string
  summary: string
  description: string
  image: MediaSrc
  gallery: MediaSrc[]
  capabilities: string[]
  specs: KeyValue[]
  industries: string[]
  faqs: { q: string; a: string }[]
  visible: boolean
  order: number
}

export interface Industry {
  id: string
  slug: string
  name: string
  summary: string
  description: string
  image: MediaSrc
  work: string[]
  visible: boolean
  order: number
}

export interface PortfolioProject {
  id: string
  slug: string
  title: string
  category: string
  location: string
  year: string
  client: string
  summary: string
  description: string
  scope: string[]
  materials: string[]
  specs: KeyValue[]
  images: MediaSrc[]
  featured: boolean
  published: boolean
  serviceIds: string[]
  industryId?: string
  order: number
  updatedAt: string
  /** Illustrative project shipped with the prototype (stock photography). */
  sample: boolean
}

export interface Testimonial {
  id: string
  quote: string
  name: string
  role: string
  company: string
  location: string
  rating: number
  published: boolean
  featured: boolean
  sample: boolean
  createdAt: string
}

export interface Machine {
  id: string
  name: string
  category: string
  spec: string
  detail: string
  image: MediaSrc
  visible: boolean
}

export interface Stat {
  id: string
  value: number
  suffix: string
  label: string
  description: string
}

export interface Faq {
  id: string
  question: string
  answer: string
  category: string
}

export interface SeoEntry {
  path: string
  label: string
  title: string
  description: string
}

export interface SiteContent {
  hero: {
    eyebrow: string
    headlineA: string
    headlineB: string
    copy: string
    primaryCta: string
    secondaryCta: string
    image: MediaSrc
    caption: string
  }
  stats: Stat[]
  showSampleLabels: boolean
  about: {
    heading: string
    body: string[]
    points: string[]
    image: MediaSrc
    detailImage: MediaSrc
  }
  aboutPage: {
    heading: string
    intro: string
    story: string[]
    values: { title: string; text: string }[]
    approach: { title: string; text: string }[]
  }
  why: { id: string; title: string; text: string; proof: string }[]
  quality: {
    intro: string
    steps: { title: string; text: string; checks: string[] }[]
    safety: { title: string; text: string }[]
    documents: string[]
  }
  infrastructure: {
    intro: string
    facts: KeyValue[]
  }
  cta: { heading: string; copy: string }
  faqs: Faq[]
  seo: SeoEntry[]
}

export interface Address {
  line1: string
  line2?: string
  city: string
  state: string
  stateCode: string
  pincode: string
}

export interface CompanyProfile {
  name: string
  legalName: string
  tagline: string
  phone: string
  whatsapp: string
  email: string
  website: string
  address: Address & { country: string }
  mapQuery: string
  coordinates: { lat: number; lng: number }
  hours: { day: string; open: string; close: string; closed: boolean }[]
  gstin: string
  pan: string
  bank: { name: string; account: string; ifsc: string; branch: string }
  social: { label: string; url: string }[]
  quotationPrefix: string
  invoicePrefix: string
  quotationTerms: string[]
  invoiceTerms: string[]
  defaultValidityDays: number
  defaultPaymentDays: number
  timezone: string
  signatory: { name: string; designation: string }
}

export type GoogleConnection = 'connected' | 'not_connected' | 'pending'

export interface GoogleBusinessProfile {
  connection: GoogleConnection
  businessName: string
  category: string
  additionalCategories: string[]
  description: string
  phone: string
  website: string
  address: string
  serviceArea: string[]
  hours: { day: string; open: string; close: string; closed: boolean }[]
  photos: MediaSrc[]
}

export type TrackedEventType = 'whatsapp_click' | 'phone_click' | 'email_click' | 'quote_submit' | 'contact_submit'
export interface TrackedEvent {
  id: string
  type: TrackedEventType
  at: string
  path: string
}

/* ---------------------------------------------------------------------- CRM */

export const LEAD_STATUSES = ['new', 'contacted', 'discussion', 'quoted', 'negotiation', 'won', 'lost'] as const
export type LeadStatus = (typeof LEAD_STATUSES)[number]

export const LEAD_SOURCES = ['Website form', 'Quote request', 'WhatsApp', 'Phone call', 'Google Business', 'Referral', 'Email', 'Trade directory'] as const
export type LeadSource = (typeof LEAD_SOURCES)[number]

export interface Attachment {
  id: string
  name: string
  size: number
  type: string
  /** Object URL for files attached in this browser session. */
  url?: string
}

export interface Note {
  id: string
  body: string
  authorId: string
  createdAt: string
}

export interface Enquiry {
  id: string
  ref: string
  name: string
  company: string
  phone: string
  email: string
  service: string
  location: string
  description: string
  budget?: string
  source: LeadSource
  status: LeadStatus
  assigneeId?: string
  followUp?: string
  estimatedValue?: number
  createdAt: string
  updatedAt: string
  attachments: Attachment[]
  notes: Note[]
  clientId?: string
  lostReason?: string
}

export interface Client {
  id: string
  code: string
  company: string
  contactName: string
  designation: string
  phone: string
  email: string
  gstin: string
  pan: string
  industry: string
  website: string
  billing: Address
  shipping: Address
  notes: Note[]
  createdAt: string
  enquiryId?: string
  status: 'active' | 'inactive'
}

export interface LineItem {
  id: string
  description: string
  specification: string
  hsn: string
  qty: number
  unit: string
  rate: number
  discountPct: number
  taxPct: number
}

export interface ExtraCharge {
  id: string
  label: string
  amount: number
  taxPct: number
}

export interface CommercialDoc {
  items: LineItem[]
  transport: number
  transportTaxPct: number
  charges: ExtraCharge[]
}

export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'declined'

export interface Quotation extends CommercialDoc {
  id: string
  number: string
  revision: number
  clientId: string
  enquiryId?: string
  subject: string
  date: string
  validUntil: string
  status: QuotationStatus
  terms: string[]
  notes: string
  preparedBy: string
  sentAt?: string
  acceptedAt?: string
  declinedAt?: string
  invoiceId?: string
  createdAt: string
  updatedAt: string
}

export type InvoiceStoredStatus = 'draft' | 'sent'

export interface Invoice extends CommercialDoc {
  id: string
  number: string
  clientId: string
  quotationId?: string
  projectId?: string
  poNumber: string
  issueDate: string
  dueDate: string
  status: InvoiceStoredStatus
  terms: string[]
  notes: string
  sentAt?: string
  createdAt: string
  updatedAt: string
}

export const PAYMENT_MODES = ['NEFT', 'RTGS', 'IMPS', 'UPI', 'Cheque', 'Cash'] as const
export type PaymentMode = (typeof PAYMENT_MODES)[number]

export interface Payment {
  id: string
  invoiceId: string
  clientId: string
  amount: number
  date: string
  mode: PaymentMode
  reference: string
  note: string
  recordedBy: string
  createdAt: string
}

export const PROJECT_STAGES = [
  'Requirement Confirmation',
  'Design & Planning',
  'Material Procurement',
  'Fabrication',
  'Quality Inspection',
  'Dispatch',
  'Delivery',
  'Completed',
] as const

export type ProjectHealth = 'on_track' | 'at_risk' | 'delayed' | 'on_hold'

export interface StageRecord {
  plannedEnd: string
  completedAt?: string
  note?: string
}

export interface Project {
  id: string
  code: string
  name: string
  clientId: string
  quotationId?: string
  value: number
  startDate: string
  expectedCompletion: string
  managerId: string
  /** Index into PROJECT_STAGES of the stage currently in progress (7 = completed). */
  stage: number
  health: ProjectHealth
  description: string
  location: string
  tonnage: number
  stages: StageRecord[]
  createdAt: string
  updatedAt: string
}

export const DOCUMENT_KINDS = ['Drawing', 'Purchase order', 'Quotation', 'Invoice', 'Test certificate', 'Inspection report', 'Site photo', 'Contract', 'Other'] as const
export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

export interface DocumentFile {
  id: string
  name: string
  kind: DocumentKind
  size: number
  mime: string
  uploadedAt: string
  uploadedBy: string
  clientId?: string
  projectId?: string
  enquiryId?: string
  url?: string
  /** Set for files released from the Design Studio: the file stays there, behind its download rules. */
  studioPath?: string
}

export type ActivityType = 'enquiry' | 'status' | 'note' | 'quotation' | 'invoice' | 'payment' | 'project' | 'client' | 'document' | 'content' | 'team'

export interface Activity {
  id: string
  type: ActivityType
  message: string
  actorId?: string
  at: string
  link?: string
}

export interface AppNotification {
  id: string
  kind: 'enquiry' | 'payment' | 'quotation' | 'followup' | 'project' | 'invoice'
  title: string
  body: string
  at: string
  read: boolean
  link?: string
}

export const ROLES = ['owner', 'admin', 'sales', 'accounts', 'projects', 'content'] as const
export type Role = (typeof ROLES)[number]

export const MODULE_KEYS = [
  'dashboard',
  'analytics',
  'enquiries',
  'clients',
  'projects',
  'portfolio',
  'services',
  'quotations',
  'invoices',
  'payments',
  'documents',
  'testimonials',
  'website',
  'google',
  'team',
  'settings',
] as const
export type ModuleKey = (typeof MODULE_KEYS)[number]

export const PERMISSIONS = ['view', 'create', 'edit', 'delete'] as const
export type Permission = (typeof PERMISSIONS)[number]
export type PermissionMatrix = Record<Role, Record<ModuleKey, Permission[]>>

export interface TeamMember {
  id: string
  name: string
  email: string
  phone: string
  role: Role
  title: string
  status: 'active' | 'invited' | 'suspended'
  lastActive?: string
  joinedAt: string
}
