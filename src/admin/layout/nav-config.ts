import type { LucideIcon } from 'lucide-react'
import { Boxes, Building2, ChartColumn, ClipboardCheck, DraftingCompass, FileOutput, FileText, FolderKanban, FolderOpen, Gauge, Globe, History, Images, Inbox, LayoutDashboard, LayoutTemplate, Layers, MessageSquareQuote, Package, Palette, ReceiptText, Settings, SlidersHorizontal, SquarePlus, Store, Users, Wallet } from 'lucide-react'
import type { ModuleKey } from '@/data/types'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  module: ModuleKey | 'studio'
  end?: boolean
}

export interface NavGroup {
  label: string
  items: NavItem[]
  /** Design Studio group: shown only to members with a Studio role, collapsible. */
  studio?: boolean
}
export const studioNav: NavItem[] = [
  { to: '/admin/studio', label: 'Design Studio Overview', icon: Gauge, module: 'studio', end: true },
  { to: '/admin/studio/projects', label: 'Drawing Projects', icon: DraftingCompass, module: 'studio' },
  { to: '/admin/studio/new', label: 'New Design', icon: SquarePlus, module: 'studio' },
  { to: '/admin/studio/templates', label: 'Template Library', icon: LayoutTemplate, module: 'studio' },
  { to: '/admin/studio/components', label: 'Component Library', icon: Boxes, module: 'studio' },
  { to: '/admin/studio/materials', label: 'Materials & Finishes', icon: Palette, module: 'studio' },
  { to: '/admin/studio/packages', label: 'Packages & Pricing', icon: Package, module: 'studio' },
  { to: '/admin/studio/deliverables', label: 'Customer Deliverables', icon: FileOutput, module: 'studio' },
  { to: '/admin/studio/approvals', label: 'Approvals', icon: ClipboardCheck, module: 'studio' },
  { to: '/admin/studio/revisions', label: 'Revision History', icon: History, module: 'studio' },
  { to: '/admin/studio/settings', label: 'Studio Settings', icon: SlidersHorizontal, module: 'studio' },
]
export const adminNav: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, module: 'dashboard', end: true },
      { to: '/admin/analytics', label: 'Analytics', icon: ChartColumn, module: 'analytics' },
    ],
  },
  {
    label: 'Sales',
    items: [
      { to: '/admin/enquiries', label: 'Enquiries & Leads', icon: Inbox, module: 'enquiries' },
      { to: '/admin/clients', label: 'Clients', icon: Building2, module: 'clients' },
      { to: '/admin/quotations', label: 'Quotations', icon: FileText, module: 'quotations' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/admin/projects', label: 'Projects', icon: FolderKanban, module: 'projects' },
      { to: '/admin/documents', label: 'Documents', icon: FolderOpen, module: 'documents' },
    ],
  },
  { label: 'Design Studio', studio: true, items: studioNav },
  {
    label: 'Finance',
    items: [
      { to: '/admin/invoices', label: 'Invoices', icon: ReceiptText, module: 'invoices' },
      { to: '/admin/payments', label: 'Payments', icon: Wallet, module: 'payments' },
    ],
  },
  {
    label: 'Website',
    items: [
      { to: '/admin/portfolio', label: 'Portfolio', icon: Images, module: 'portfolio' },
      { to: '/admin/services', label: 'Services', icon: Layers, module: 'services' },
      { to: '/admin/testimonials', label: 'Testimonials', icon: MessageSquareQuote, module: 'testimonials' },
      { to: '/admin/website', label: 'Website Management', icon: Globe, module: 'website' },
      { to: '/admin/google-business', label: 'Google Business', icon: Store, module: 'google' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/admin/team', label: 'Team & Permissions', icon: Users, module: 'team' },
      { to: '/admin/settings', label: 'Company Settings', icon: Settings, module: 'settings' },
    ],
  },
]

export const flatNav = adminNav.flatMap((g) => g.items)
