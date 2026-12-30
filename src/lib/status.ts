import type { LeadStatus, ModuleKey, ProjectHealth, Role, TeamMember } from '@/data/types'
import type { InvoiceDisplayStatus, QuotationDisplayStatus } from './finance'

export type Tone = 'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'muted'

export interface StatusMeta {
  label: string
  tone: Tone
  hint?: string
}

export const leadStatusMeta: Record<LeadStatus, StatusMeta> = {
  new: { label: 'New', tone: 'accent', hint: 'Received, not yet contacted' },
  contacted: { label: 'Contacted', tone: 'info', hint: 'First call or message done' },
  discussion: { label: 'Requirement Discussion', tone: 'neutral', hint: 'Scope, drawings and site details being clarified' },
  quoted: { label: 'Quotation Sent', tone: 'warning', hint: 'Commercial offer shared' },
  negotiation: { label: 'Negotiation', tone: 'warning', hint: 'Price, terms or schedule under discussion' },
  won: { label: 'Won', tone: 'success', hint: 'Order confirmed' },
  lost: { label: 'Lost', tone: 'danger', hint: 'Closed without an order' },
}

export const quotationStatusMeta: Record<QuotationDisplayStatus, StatusMeta> = {
  draft: { label: 'Draft', tone: 'muted' },
  sent: { label: 'Sent', tone: 'info' },
  accepted: { label: 'Accepted', tone: 'success' },
  invoiced: { label: 'Invoiced', tone: 'neutral', hint: 'Accepted and converted to an invoice' },
  declined: { label: 'Declined', tone: 'danger' },
  expired: { label: 'Expired', tone: 'warning', hint: 'Validity date has passed without a decision' },
}

export const invoiceStatusMeta: Record<InvoiceDisplayStatus, StatusMeta> = {
  draft: { label: 'Draft', tone: 'muted' },
  sent: { label: 'Sent', tone: 'info' },
  partial: { label: 'Partially Paid', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'danger', hint: 'Due date passed with a balance outstanding' },
}

export const projectHealthMeta: Record<ProjectHealth | 'completed', StatusMeta> = {
  on_track: { label: 'On track', tone: 'success' },
  at_risk: { label: 'At risk', tone: 'warning' },
  delayed: { label: 'Delayed', tone: 'danger' },
  on_hold: { label: 'On hold', tone: 'muted' },
  completed: { label: 'Completed', tone: 'neutral' },
}

export const projectHealthKey = (p: { stage: number; health: ProjectHealth }): ProjectHealth | 'completed' => (p.stage >= 7 ? 'completed' : p.health)

export const roleMeta: Record<Role, { label: string; description: string }> = {
  owner: { label: 'Owner', description: 'Full access including billing, team and company settings' },
  admin: { label: 'Administrator', description: 'Manages all modules except ownership transfer' },
  sales: { label: 'Sales', description: 'Enquiries, clients and quotations' },
  accounts: { label: 'Accounts', description: 'Invoices, payments and client billing details' },
  projects: { label: 'Projects', description: 'Fabrication projects, documents and dispatch' },
  content: { label: 'Content editor', description: 'Website pages, portfolio, services and testimonials' },
}

export const moduleLabels: Record<ModuleKey, string> = {
  dashboard: 'Dashboard',
  analytics: 'Analytics',
  enquiries: 'Enquiries & Leads',
  clients: 'Clients',
  projects: 'Projects',
  portfolio: 'Portfolio',
  services: 'Services',
  quotations: 'Quotations',
  invoices: 'Invoices',
  payments: 'Payments',
  documents: 'Documents',
  testimonials: 'Testimonials',
  website: 'Website Management',
  google: 'Google Business',
  team: 'Team & Permissions',
  settings: 'Company Settings',
}

export const memberStatusMeta: Record<TeamMember['status'], StatusMeta> = {
  active: { label: 'Active', tone: 'success' },
  invited: { label: 'Invite pending', tone: 'warning' },
  suspended: { label: 'Suspended', tone: 'muted' },
}
