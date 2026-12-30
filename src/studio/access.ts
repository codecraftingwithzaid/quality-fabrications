import type { Role, TeamMember } from '@/data/types'
import type { StudioRole } from './types'

/**
 * Studio roles and capabilities. This is the single source of truth for what each role may do;
 * the UI and the store actions both check it. In this browser-only build it is a client-side
 * control, not a security boundary — a server must enforce the same matrix in production.
 */
export const STUDIO_ROLE_META: Record<StudioRole, { label: string; description: string }> = {
  studio_admin: { label: 'Studio Administrator', description: 'Everything in the Studio, including settings, access, overrides and pricing.' },
  designer: { label: 'Designer', description: 'Creates projects, edits models, templates and libraries, and submits revisions for review.' },
  reviewer: { label: 'Engineer / Reviewer', description: 'Reviews submitted revisions, approves or requests changes, and publishes templates.' },
  sales: { label: 'Sales / Quotation Manager', description: 'Prices drawing packages, raises quotations and invoices, and releases paid deliverables.' },
  viewer: { label: 'Read-only Viewer', description: 'Views projects and watermarked previews only.' },
}

export const CAPABILITY_LIST = [
  'view',
  'project.create',
  'project.edit',
  'project.archive',
  'model.edit',
  'review.submit',
  'review.decide',
  'template.edit',
  'template.publish',
  'library.edit',
  'packages.edit',
  'commerce.manage',
  'deliverable.generate',
  'deliverable.release',
  'deliverable.download',
  'deliverable.override',
  'settings.edit',
  'access.manage',
] as const
export type Capability = (typeof CAPABILITY_LIST)[number]

export const CAPABILITY_LABELS: Record<Capability, string> = {
  view: 'View the Studio',
  'project.create': 'Create drawing projects',
  'project.edit': 'Edit project details',
  'project.archive': 'Archive and restore projects',
  'model.edit': 'Edit designs',
  'review.submit': 'Submit revisions for review',
  'review.decide': 'Approve or request changes',
  'template.edit': 'Create and edit templates',
  'template.publish': 'Publish and archive templates',
  'library.edit': 'Edit components and materials',
  'packages.edit': 'Configure packages and pricing',
  'commerce.manage': 'Create quotations and invoices',
  'deliverable.generate': 'Generate previews and documents',
  'deliverable.release': 'Release deliverables to customers',
  'deliverable.download': 'Download released (unwatermarked) files',
  'deliverable.override': 'Override the payment / approval gate',
  'settings.edit': 'Change Studio settings',
  'access.manage': 'Assign Studio roles',
}

const ALL = [...CAPABILITY_LIST]
export const CAPABILITIES: Record<StudioRole, readonly Capability[]> = {
  studio_admin: ALL,
  designer: ['view', 'project.create', 'project.edit', 'model.edit', 'review.submit', 'template.edit', 'library.edit', 'deliverable.generate'],
  reviewer: ['view', 'project.edit', 'review.decide', 'template.publish', 'deliverable.generate'],
  sales: ['view', 'project.create', 'project.edit', 'packages.edit', 'commerce.manage', 'deliverable.generate', 'deliverable.release', 'deliverable.download'],
  viewer: ['view'],
}

/** Studio role a business role gets unless a Studio administrator assigns another one. */
export function defaultStudioRole(role: Role): StudioRole | 'none' {
  switch (role) {
    case 'owner':
    case 'admin':
      return 'studio_admin'
    case 'projects':
      return 'designer'
    case 'sales':
      return 'sales'
    case 'accounts':
      return 'viewer'
    case 'content':
      return 'none'
  }
}

export function studioRoleOf(member: Pick<TeamMember, 'id' | 'role' | 'status'> | undefined, access: Record<string, StudioRole | 'none'>): StudioRole | 'none' {
  if (!member || member.status !== 'active') return 'none'
  return access[member.id] ?? defaultStudioRole(member.role)
}

export const can = (role: StudioRole | 'none', cap: Capability) => role !== 'none' && CAPABILITIES[role].includes(cap)

export class AccessError extends Error {
  capability: Capability
  constructor(capability: Capability) {
    super(`Your Studio role does not allow: ${CAPABILITY_LABELS[capability].toLowerCase()}.`)
    this.name = 'AccessError'
    this.capability = capability
  }
}

export const roleLabel = (role: StudioRole | 'none') => (role === 'none' ? 'No Studio access' : STUDIO_ROLE_META[role].label)
