import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { financialYear } from '@/lib/dates'
import { uid } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useContent } from '@/store/content-store'
import { persistentStorage } from '@/store/storage'
import { AccessError, can, studioRoleOf, type Capability } from '../access'
import { commercialIndex, releaseGate, revisionLabel } from '../commerce'
import type { ActivityKind, ComponentPreset, Deliverable, DrawingOrder, DrawingPackage, DrawingProject, DrawingTemplate, ModelVersion, ProjectSummary, Review, Revision, StudioActivity, StudioMaterial, StudioRole, StudioSettings, TemplateCategory, WorkflowStatus } from '../types'
import { isSystemTemplateId, LEGACY_SEED_TIME, legacySeedTemplates } from '../catalogue/legacy-seeds'
import { stableStringify } from '../model/stable'
import { toCategory } from '../types'
import { fileDb } from './model-db'
import { seedComponents, seedMaterials, seedPackages, seedProjects, seedSettings } from './seed'

export const STUDIO_STORE_KEY = 'qf-studio'
export const templateVersionKey = (id: string, version: number) => `tpl:${id}@v${version}`

export interface NewProjectInput {
  title: string
  clientId: string
  category: TemplateCategory
  templateId?: string
  templateVersion?: number
  designerId: string
  reviewerId?: string
  businessProjectId?: string
  dueDate?: string
  description?: string
  summary: ProjectSummary
  materialIds: string[]
}

interface StudioData {
  projects: DrawingProject[]
  templates: DrawingTemplate[]
  components: ComponentPreset[]
  materials: StudioMaterial[]
  packages: DrawingPackage[]
  orders: DrawingOrder[]
  deliverables: Deliverable[]
  revisions: Revision[]
  reviews: Review[]
  versions: ModelVersion[]
  /** Per member: favourite templates. */
  prefs: Record<string, { favourites: string[] }>
  activity: StudioActivity[]
  settings: StudioSettings
}

export interface StudioState extends StudioData {
  log: (kind: ActivityKind, message: string, actorId?: string, projectId?: string, link?: string) => void
  createProject: (input: NewProjectInput, actorId: string) => DrawingProject
  updateProject: (id: string, patch: Partial<DrawingProject>, actorId: string) => void
  setProjectStatus: (id: string, status: WorkflowStatus, actorId: string) => void
  archiveProjects: (ids: string[], actorId: string) => void
  restoreProject: (id: string, actorId: string) => void
  deleteProject: (id: string, actorId: string) => void
  addAttachment: (projectId: string, att: DrawingProject['attachments'][number], actorId: string) => void
  removeAttachment: (projectId: string, attId: string, actorId: string) => void
  recordSave: (projectId: string, summary: ProjectSummary, materialIds: string[], actorId: string) => void
  addVersion: (v: Omit<ModelVersion, 'id'>) => ModelVersion
  nextVersionNumber: (projectId: string) => number
  withdrawRevision: (projectId: string, actorId: string) => void
  addRevision: (rev: Omit<Revision, 'id' | 'label' | 'status' | 'index'> & { index: number }, actorId: string) => Revision
  decideRevision: (revisionId: string, decision: 'approved' | 'changes_requested', comment: string, actorId: string, validation: { errors: number; warnings: number }) => void
  reopenProject: (projectId: string, actorId: string) => void
  saveTemplate: (t: DrawingTemplate, actorId: string) => void
  /** Copies a built-in or company template into a new company draft. */
  duplicateTemplate: (source: DrawingTemplate, actorId: string) => string
  setTemplateStatus: (id: string, status: DrawingTemplate['status'], actorId: string, notes?: string) => void
  toggleFavourite: (templateId: string, userId: string) => void
  setFeatured: (templateId: string, featured: boolean, actorId: string) => void
  savePreset: (p: ComponentPreset, actorId: string) => void
  duplicatePreset: (id: string, actorId: string) => string
  setPresetStatus: (id: string, status: ComponentPreset['status'], actorId: string) => void
  saveMaterial: (m: StudioMaterial, actorId: string) => void
  duplicateMaterial: (id: string, actorId: string) => string
  setMaterialStatus: (id: string, status: StudioMaterial['status'], actorId: string) => void
  savePackage: (p: DrawingPackage, actorId: string) => void
  duplicatePackage: (id: string, actorId: string) => string
  setPackageStatus: (id: string, status: DrawingPackage['status'], actorId: string) => void
  saveOrder: (o: DrawingOrder, actorId: string) => void
  approveOrder: (id: string, actorId: string) => void
  cancelOrder: (id: string, actorId: string) => void
  linkOrder: (id: string, patch: Pick<DrawingOrder, 'quotationId' | 'invoiceId'>, actorId: string) => void
  addDeliverable: (d: Deliverable, actorId: string, override?: string) => void
  releaseDeliverable: (id: string, opts: { expiresAt?: string; allowDownload: boolean; recipient?: string; override?: string }, actorId: string) => void
  revokeDeliverable: (id: string, actorId: string) => void
  recordDownload: (id: string, file: string, actorId: string) => void
  addDeliverableNote: (id: string, body: string, actorId: string) => void
  updateSettings: (patch: Partial<StudioSettings>, actorId: string) => void
  setAccess: (userId: string, role: StudioRole | 'none', actorId: string) => void
  resetStudio: (actorId: string) => void
}

export function createStudioSeed(): StudioData {
  const company = useContent.getState().company
  const settings = seedSettings(company)
  return {
    projects: seedProjects(settings.numberPrefix),
    templates: [],
    components: seedComponents(),
    materials: seedMaterials(),
    packages: seedPackages(),
    orders: [],
    deliverables: [],
    revisions: [],
    reviews: [],
    versions: [],
    activity: [],
    prefs: {},
    settings,
  }
}

const now = () => new Date().toISOString()
const DATA_KEYS: (keyof StudioData)[] = ['projects', 'templates', 'components', 'materials', 'packages', 'orders', 'deliverables', 'revisions', 'reviews', 'versions', 'activity', 'prefs', 'settings']

/**
 * Store version 1 → 2 (template library). Categories on templates and projects move to the new
 * ten categories. Seeded templates that are byte-identical to the original seeds are removed:
 * the built-in catalogue now provides them under the same ids. Edited copies are kept and take
 * precedence. New seed materials and presets are added when missing; nothing is deleted.
 */
export function migrateStudio(persisted: unknown, version: number): Partial<StudioData> {
  const p = { ...((persisted ?? {}) as Partial<StudioData> & Record<string, unknown>) }
  if (version < 2) {
    const seeds = new Map(legacySeedTemplates().map((t) => [t.id, stableStringify(t)]))
    p.templates = ((p.templates ?? []) as unknown as Record<string, unknown>[])
      .filter((t) => !(seeds.has(t.id as string) && seeds.get(t.id as string) === stableStringify(t)))
      .map((t) => ({ ...t, category: toCategory(t.category as string), origin: 'company' })) as unknown as DrawingTemplate[]
    p.projects = (p.projects ?? []).map((x) => ({ ...x, category: toCategory(x.category as string) }))
    p.prefs = p.prefs ?? {}
    const mats = seedMaterials()
    p.materials = [...(p.materials ?? []), ...mats.filter((m) => !(p.materials ?? []).some((x) => x.id === m.id))]
    const comps = seedComponents()
    p.components = [...(p.components ?? []), ...comps.filter((c) => !(p.components ?? []).some((x) => x.id === c.id))]
  }
  return p
}
export { LEGACY_SEED_TIME }

export const useStudio = create<StudioState>()(
  persist(
    (set, get) => {
      const roleOf = (actorId: string) => studioRoleOf(useBusiness.getState().team.find((m) => m.id === actorId), get().settings.access)
      const guard = (actorId: string, cap: Capability) => {
        if (!can(roleOf(actorId), cap)) throw new AccessError(cap)
      }
      const log: StudioState['log'] = (kind, message, actorId, projectId, link) => set((s) => ({ activity: [{ id: uid('sa'), at: now(), kind, message, actorId, projectId, link }, ...s.activity].slice(0, 600) }))
      const project = (id: string) => {
        const p = get().projects.find((x) => x.id === id)
        if (!p) throw new Error('Drawing project not found')
        return p
      }
      const patchProject = (id: string, patch: Partial<DrawingProject>) => set((s) => ({ projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now() } : p)) }))
      const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item])
      const nextNumber = () => {
        const { numberPrefix } = get().settings
        const stem = `${numberPrefix}/${financialYear()}/`
        const max = get().projects.filter((p) => p.number.startsWith(stem)).reduce((m, p) => Math.max(m, Number(p.number.slice(stem.length)) || 0), 0)
        return `${stem}${String(max + 1).padStart(4, '0')}`
      }
      return {
        ...createStudioSeed(),
        log,

        createProject: (input, actorId) => {
          guard(actorId, 'project.create')
          if (!input.title.trim()) throw new Error('Enter a drawing title')
          if (!input.clientId) throw new Error('Choose a customer')
          const p: DrawingProject = {
            id: uid('dp'),
            number: nextNumber(),
            title: input.title.trim(),
            clientId: input.clientId,
            businessProjectId: input.businessProjectId,
            designerId: input.designerId,
            reviewerId: input.reviewerId,
            category: input.category,
            templateId: input.templateId,
            templateVersion: input.templateVersion,
            description: input.description ?? '',
            internalNotes: '',
            customerNotes: '',
            dueDate: input.dueDate,
            status: 'draft',
            summary: input.summary,
            materialIds: input.materialIds,
            attachments: [],
            createdAt: now(),
            createdBy: actorId,
            updatedAt: now(),
          }
          set((s) => ({ projects: [...s.projects, p] }))
          log('project', `Drawing project ${p.number} created — ${p.title}`, actorId, p.id, `/admin/studio/projects/${p.id}`)
          return p
        },
        updateProject: (id, patch, actorId) => {
          guard(actorId, 'project.edit')
          const p = project(id)
          if (p.status === 'archived') throw new Error('Archived projects are read-only. Restore it first.')
          const { status: _status, number: _number, ...safe } = patch
          void _status
          void _number
          patchProject(id, { ...safe, lastEditedBy: actorId })
          log('project', `${p.number} details updated`, actorId, id, `/admin/studio/projects/${id}`)
        },
        setProjectStatus: (id, status, actorId) => {
          const p = project(id)
          const cap: Capability = status === 'archived' ? 'project.archive' : status === 'approved' || status === 'changes_requested' ? 'review.decide' : 'project.edit'
          guard(actorId, cap)
          patchProject(id, { status })
          log('project', `${p.number} moved to ${status.replace(/_/g, ' ')}`, actorId, id, `/admin/studio/projects/${id}`)
        },
        archiveProjects: (ids, actorId) => {
          guard(actorId, 'project.archive')
          set((s) => ({ projects: s.projects.map((p) => (ids.includes(p.id) && p.status !== 'archived' ? { ...p, archivedFrom: p.status, status: 'archived', updatedAt: now() } : p)) }))
          log('project', ids.length === 1 ? `${project(ids[0]!).number} archived` : `${ids.length} drawing projects archived`, actorId, ids.length === 1 ? ids[0] : undefined)
        },
        restoreProject: (id, actorId) => {
          guard(actorId, 'project.archive')
          const p = project(id)
          patchProject(id, { status: p.archivedFrom ?? 'in_progress', archivedFrom: undefined })
          log('project', `${p.number} restored from archive`, actorId, id, `/admin/studio/projects/${id}`)
        },
        deleteProject: (id, actorId) => {
          guard(actorId, 'project.archive')
          const p = project(id)
          const s = get()
          if (p.status !== 'draft' || s.revisions.some((r) => r.projectId === id) || s.orders.some((o) => o.projectId === id)) throw new Error('Only draft projects without revisions or orders can be deleted. Archive it instead.')
          set((st) => ({ projects: st.projects.filter((x) => x.id !== id), versions: st.versions.filter((v) => v.projectId !== id) }))
          log('project', `${p.number} deleted`, actorId)
        },
        addAttachment: (projectId, att, actorId) => {
          guard(actorId, 'project.edit')
          patchProject(projectId, { attachments: [...project(projectId).attachments, att] })
          log('project', `${att.name} attached to ${project(projectId).number}`, actorId, projectId, `/admin/studio/projects/${projectId}`)
        },
        removeAttachment: (projectId, attId, actorId) => {
          guard(actorId, 'project.edit')
          const p = project(projectId)
          patchProject(projectId, { attachments: p.attachments.filter((a) => a.id !== attId) })
        },
        recordSave: (projectId, summary, materialIds, actorId) => {
          const p = project(projectId)
          patchProject(projectId, { summary, materialIds, modelSavedAt: now(), lastEditedBy: actorId, status: p.status === 'draft' ? 'in_progress' : p.status })
        },
        nextVersionNumber: (projectId) => get().versions.filter((x) => x.projectId === projectId).reduce((m, x) => Math.max(m, x.n), 0) + 1,
        addVersion: (v) => {
          const version: ModelVersion = { ...v, id: uid('ver') }
          set((s) => ({ versions: [...s.versions, version] }))
          log('model', `Version ${v.n} saved${v.label ? ` — ${v.label}` : ''}`, v.savedBy, v.projectId, `/admin/studio/editor/${v.projectId}`)
          return version
        },
        withdrawRevision: (projectId, actorId) => {
          guard(actorId, 'review.submit')
          const p = project(projectId)
          const rev = get().revisions.find((r) => r.projectId === projectId && r.status === 'submitted')
          if (!rev) throw new Error('There is no submitted revision to withdraw')
          set((st) => ({ revisions: st.revisions.map((r) => (r.id === rev.id ? { ...r, status: 'superseded' as const, reviewComment: 'Withdrawn by the designer' } : r)) }))
          patchProject(projectId, { status: 'in_progress' })
          log('revision', `Revision ${rev.label} of ${p.number} withdrawn from review`, actorId, projectId, `/admin/studio/projects/${projectId}?tab=revisions`)
        },
        addRevision: (rev, actorId) => {
          guard(actorId, 'review.submit')
          const p = project(rev.projectId)
          const r: Revision = { ...rev, id: uid('rev'), label: revisionLabel(rev.index, get().settings.revisionScheme), status: 'submitted' }
          set((s) => ({ revisions: [...s.revisions.map((x) => (x.projectId === r.projectId && x.status === 'submitted' ? { ...x, status: 'superseded' as const } : x)), r] }))
          patchProject(p.id, { status: 'awaiting_review', workingFrom: undefined })
          log('revision', `Revision ${r.label} of ${p.number} submitted for review`, actorId, p.id, `/admin/studio/projects/${p.id}?tab=revisions`)
          return r
        },
        decideRevision: (revisionId, decision, comment, actorId, validation) => {
          guard(actorId, 'review.decide')
          const r = get().revisions.find((x) => x.id === revisionId)
          if (!r) throw new Error('Revision not found')
          if (r.status !== 'submitted') throw new Error('Only submitted revisions can be reviewed')
          if (get().settings.rules.requireDifferentReviewer && r.authorId === actorId) throw new Error('The author cannot review their own revision. Another reviewer must decide.')
          if (decision === 'approved' && validation.errors > 0) throw new Error('This revision has validation errors. Request changes instead.')
          if (decision === 'changes_requested' && comment.trim().length < 5) throw new Error('Describe the changes you need')
          const at = now()
          set((s) => ({
            revisions: s.revisions.map((x) => (x.id === revisionId ? { ...x, status: decision, reviewerId: actorId, reviewedAt: at, reviewComment: comment.trim() } : x)),
            reviews: [...s.reviews, { id: uid('rvw'), projectId: r.projectId, revisionId, reviewerId: actorId, decision, comment: comment.trim(), at, validation }],
          }))
          const p = project(r.projectId)
          patchProject(r.projectId, decision === 'approved' ? { status: 'approved', approvedAt: at } : { status: 'changes_requested' })
          log('review', `Revision ${r.label} of ${p.number} ${decision === 'approved' ? 'approved' : 'returned with changes requested'}`, actorId, p.id, `/admin/studio/projects/${p.id}?tab=revisions`)
        },
        reopenProject: (projectId, actorId) => {
          guard(actorId, 'model.edit')
          const p = project(projectId)
          const latest = [...get().revisions].filter((r) => r.projectId === projectId && r.status === 'approved').sort((a, b) => b.index - a.index)[0]
          patchProject(projectId, { status: 'in_progress', workingFrom: latest?.id })
          log('revision', `New working revision started on ${p.number}${latest ? ` from ${latest.label}` : ''}`, actorId, projectId, `/admin/studio/editor/${projectId}`)
        },

        saveTemplate: (t, actorId) => {
          guard(actorId, 'template.edit')
          const exists = get().templates.find((x) => x.id === t.id)
          if (!exists && isSystemTemplateId(t.id)) throw new Error('Built-in templates are read-only. Duplicate the template to change it.')
          if (!t.name.trim()) throw new Error('Enter a template name')
          const next: DrawingTemplate = { ...t, updatedAt: now(), status: exists?.status === 'published' && t.status === 'published' ? 'draft' : t.status }
          set((s) => ({ templates: upsert(s.templates, next) }))
          log('template', exists ? `Template "${t.name}" updated` : `Template "${t.name}" created`, actorId, undefined, `/admin/studio/templates/${t.id}`)
        },
        duplicateTemplate: (t, actorId) => {
          guard(actorId, 'template.edit')
          if (t.support === 'catalogue') throw new Error('Catalogue-only templates have no design to copy yet')
          const copy: DrawingTemplate = { ...structuredClone(t), id: uid('tpl'), name: `${t.name} (copy)`, status: 'draft', version: 1, publishedAt: undefined, authorId: actorId, createdAt: now(), updatedAt: now(), origin: 'company', basedOn: { id: t.id, version: t.version }, featured: undefined, changelog: [{ version: 1, date: now(), notes: `Copied from ${t.name} v${t.version}.` }] }
          set((s) => ({ templates: [...s.templates, copy] }))
          log('template', `Template "${t.name}" duplicated`, actorId, undefined, `/admin/studio/templates/${copy.id}`)
          return copy.id
        },
        setTemplateStatus: (id, status, actorId, notes) => {
          guard(actorId, status === 'draft' ? 'template.edit' : 'template.publish')
          const t = get().templates.find((x) => x.id === id)
          if (!t) throw new Error(isSystemTemplateId(id) ? 'Built-in templates cannot be published, archived or unpublished' : 'Template not found')
          const version = status === 'published' && t.publishedAt ? t.version + 1 : t.version
          const changelog = status === 'published' ? [...(t.changelog ?? []), { version, date: now(), notes: notes?.trim() || 'Published.' }] : t.changelog
          const next = { ...t, status, version, changelog, publishedAt: status === 'published' ? now() : t.publishedAt, updatedAt: now() }
          set((s) => ({ templates: s.templates.map((x) => (x.id === id ? next : x)) }))
          // Each published version is kept, so it can be compared or restored later.
          if (status === 'published') void fileDb.put(templateVersionKey(id, version), { blob: new Blob([JSON.stringify(next)], { type: 'application/json' }), name: `${next.name} v${version}.json`, mime: 'application/json', size: 0, createdAt: now() }).catch(() => undefined)
          log('template', `Template "${t.name}" ${status === 'published' ? `published (v${version})` : status === 'archived' ? 'archived' : 'moved to draft'}`, actorId, undefined, `/admin/studio/templates/${id}`)
        },

        toggleFavourite: (templateId, userId) => {
          const cur = get().prefs[userId]?.favourites ?? []
          const favourites = cur.includes(templateId) ? cur.filter((x) => x !== templateId) : [...cur, templateId]
          set((s) => ({ prefs: { ...s.prefs, [userId]: { ...s.prefs[userId], favourites } } }))
        },
        setFeatured: (templateId, featured, actorId) => {
          guard(actorId, 'template.publish')
          set((s) => ({ settings: { ...s.settings, library: { ...s.settings.library, featured: { ...(s.settings.library?.featured ?? {}), [templateId]: featured } } } }))
          log('template', `Template ${featured ? 'featured' : 'no longer featured'}`, actorId, undefined, `/admin/studio/templates/${templateId}`)
        },

        savePreset: (p, actorId) => {
          guard(actorId, 'library.edit')
          if (!p.name.trim()) throw new Error('Enter a name')
          const exists = get().components.some((x) => x.id === p.id)
          set((s) => ({ components: upsert(s.components, { ...p, updatedAt: now() }) }))
          log('library', `Component "${p.name}" ${exists ? 'updated' : 'added'}`, actorId, undefined, '/admin/studio/components')
        },
        duplicatePreset: (id, actorId) => {
          guard(actorId, 'library.edit')
          const p = get().components.find((x) => x.id === id)
          if (!p) throw new Error('Component not found')
          const copy = { ...structuredClone(p), id: uid('cp'), name: `${p.name} (copy)`, updatedAt: now(), status: 'active' as const }
          set((s) => ({ components: [...s.components, copy] }))
          log('library', `Component "${p.name}" duplicated`, actorId, undefined, '/admin/studio/components')
          return copy.id
        },
        setPresetStatus: (id, status, actorId) => {
          guard(actorId, 'library.edit')
          const p = get().components.find((x) => x.id === id)
          set((s) => ({ components: s.components.map((x) => (x.id === id ? { ...x, status, updatedAt: now() } : x)) }))
          log('library', `Component "${p?.name}" ${status === 'archived' ? 'archived' : 'restored'}`, actorId, undefined, '/admin/studio/components')
        },

        saveMaterial: (m, actorId) => {
          guard(actorId, 'library.edit')
          if (!m.name.trim()) throw new Error('Enter a name')
          const exists = get().materials.some((x) => x.id === m.id)
          set((s) => ({ materials: upsert(s.materials, { ...m, updatedAt: now() }) }))
          log('library', `Material "${m.name}" ${exists ? 'updated' : 'added'}`, actorId, undefined, '/admin/studio/materials')
        },
        duplicateMaterial: (id, actorId) => {
          guard(actorId, 'library.edit')
          const m = get().materials.find((x) => x.id === id)
          if (!m) throw new Error('Material not found')
          const copy = { ...structuredClone(m), id: uid('mat'), name: `${m.name} (copy)`, status: 'active' as const, updatedAt: now() }
          set((s) => ({ materials: [...s.materials, copy] }))
          log('library', `Material "${m.name}" duplicated`, actorId, undefined, '/admin/studio/materials')
          return copy.id
        },
        setMaterialStatus: (id, status, actorId) => {
          guard(actorId, 'library.edit')
          const m = get().materials.find((x) => x.id === id)
          set((s) => ({ materials: s.materials.map((x) => (x.id === id ? { ...x, status, updatedAt: now() } : x)) }))
          log('library', `Material "${m?.name}" ${status === 'archived' ? 'archived' : 'restored'}`, actorId, undefined, '/admin/studio/materials')
        },

        savePackage: (p, actorId) => {
          guard(actorId, 'packages.edit')
          if (!p.name.trim()) throw new Error('Enter a package name')
          if (p.pricing.mode === 'fixed' && !(p.pricing.price >= 0)) throw new Error('Enter a valid price')
          const exists = get().packages.some((x) => x.id === p.id)
          set((s) => ({ packages: upsert(s.packages, p) }))
          log('settings', `Drawing package "${p.name}" ${exists ? 'updated' : 'created'}`, actorId, undefined, '/admin/studio/packages')
        },
        duplicatePackage: (id, actorId) => {
          guard(actorId, 'packages.edit')
          const p = get().packages.find((x) => x.id === id)
          if (!p) throw new Error('Package not found')
          const copy = { ...structuredClone(p), id: uid('pkg'), name: `${p.name} (copy)`, status: 'active' as const, order: get().packages.length + 1 }
          set((s) => ({ packages: [...s.packages, copy] }))
          return copy.id
        },
        setPackageStatus: (id, status, actorId) => {
          guard(actorId, 'packages.edit')
          set((s) => ({ packages: s.packages.map((x) => (x.id === id ? { ...x, status } : x)) }))
        },

        saveOrder: (o, actorId) => {
          guard(actorId, 'commerce.manage')
          if (o.lines.some((l) => !(l.qty > 0) || !(l.rate >= 0))) throw new Error('Every line needs a quantity above zero and a rate of zero or more')
          const exists = get().orders.find((x) => x.id === o.id)
          if (exists && (exists.quotationId || exists.invoiceId)) throw new Error('This order already has a quotation or invoice. Edit the commercial document instead.')
          set((s) => ({ orders: upsert(s.orders, { ...o, updatedAt: now() }) }))
          const p = project(o.projectId)
          log('order', `${exists ? 'Drawing order updated' : 'Drawing order created'} for ${p.number} — ${o.packageName}`, actorId, p.id, `/admin/studio/projects/${p.id}?tab=commercial`)
        },
        approveOrder: (id, actorId) => {
          guard(actorId, 'commerce.manage')
          const o = get().orders.find((x) => x.id === id)
          if (!o) throw new Error('Order not found')
          set((s) => ({ orders: s.orders.map((x) => (x.id === id ? { ...x, status: 'approved', approvedBy: actorId, approvedAt: now(), updatedAt: now() } : x)) }))
          log('order', `Drawing proposal approved for ${project(o.projectId).number}`, actorId, o.projectId, `/admin/studio/projects/${o.projectId}?tab=commercial`)
        },
        cancelOrder: (id, actorId) => {
          guard(actorId, 'commerce.manage')
          const o = get().orders.find((x) => x.id === id)
          if (!o) throw new Error('Order not found')
          if (o.invoiceId) throw new Error('An invoice exists for this order. Handle it in Invoices.')
          set((s) => ({ orders: s.orders.map((x) => (x.id === id ? { ...x, status: 'cancelled', updatedAt: now() } : x)) }))
          log('order', `Drawing order cancelled for ${project(o.projectId).number}`, actorId, o.projectId)
        },
        linkOrder: (id, patch, actorId) => {
          guard(actorId, 'commerce.manage')
          set((s) => ({ orders: s.orders.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: now() } : x)) }))
        },

        addDeliverable: (d, actorId, override) => {
          guard(actorId, 'deliverable.generate')
          if (d.watermark !== 'preview') {
            const s = get()
            const cs = commercialIndex(s.orders, useBusiness.getState())(d.projectId)
            const gate = releaseGate(s.revisions.filter((r) => r.projectId === d.projectId), cs, s.settings.delivery)
            const drift = d.geometry === 'changed'
            if (!gate.ok || drift) {
              if (!override) throw new Error(drift ? 'The regenerated geometry differs from the reviewed revision. Submit a new revision for review, or override with a reason.' : `Unwatermarked files need an approved revision and a paid invoice. ${gate.reasons.join(' ')}`)
              guard(actorId, 'deliverable.override')
              if (override.trim().length < 10) throw new Error('Give a reason of at least 10 characters for the override')
              d = { ...d, override: { by: actorId, reason: override.trim(), at: now() } }
              log('deliverable', `${drift ? 'Changed geometry accepted without re-review' : 'Release gate overridden'} for ${project(d.projectId).number}: ${override.trim()}`, actorId, d.projectId, '/admin/studio/deliverables')
            }
          }
          set((s) => ({ deliverables: [d, ...s.deliverables] }))
          log('deliverable', `${d.title} generated (${d.watermark === 'preview' ? 'watermarked preview' : 'unwatermarked'})`, actorId, d.projectId, '/admin/studio/deliverables')
        },
        releaseDeliverable: (id, opts, actorId) => {
          guard(actorId, 'deliverable.release')
          const d = get().deliverables.find((x) => x.id === id)
          if (!d) throw new Error('Deliverable not found')
          if (d.state === 'revoked') throw new Error('Revoked deliverables cannot be released again. Generate a new one.')
          const s = get()
          if (d.watermark !== 'preview' && !d.override) {
            const gate = releaseGate(s.revisions.filter((r) => r.projectId === d.projectId), commercialIndex(s.orders, useBusiness.getState())(d.projectId), s.settings.delivery)
            if (!gate.ok) {
              if (!opts.override) throw new Error(gate.reasons.join(' '))
              guard(actorId, 'deliverable.override')
              if (opts.override.trim().length < 10) throw new Error('Give a reason of at least 10 characters for the override')
            }
          }
          const at = now()
          set((st) => ({
            deliverables: st.deliverables.map((x) => (x.id === id ? { ...x, state: 'released', releasedAt: at, releasedBy: actorId, expiresAt: opts.expiresAt, allowDownload: opts.allowDownload, recipient: opts.recipient, override: x.override ?? (opts.override ? { by: actorId, reason: opts.override.trim(), at } : undefined) } : x)),
          }))
          const p = project(d.projectId)
          if (d.watermark !== 'preview') {
            patchProject(p.id, { status: 'delivered', deliveredAt: at })
            set((st) => ({ revisions: st.revisions.map((r) => (r.id === d.revisionId ? { ...r, delivered: true } : r)) }))
          }
          log('deliverable', `${d.title} released${opts.recipient ? ` to ${opts.recipient}` : ''}${opts.override ? ` (override: ${opts.override.trim()})` : ''}`, actorId, p.id, '/admin/studio/deliverables')
        },
        revokeDeliverable: (id, actorId) => {
          guard(actorId, 'deliverable.release')
          const d = get().deliverables.find((x) => x.id === id)
          set((s) => ({ deliverables: s.deliverables.map((x) => (x.id === id ? { ...x, state: 'revoked' } : x)) }))
          log('deliverable', `${d?.title} revoked`, actorId, d?.projectId, '/admin/studio/deliverables')
        },
        recordDownload: (id, file, actorId) => {
          const d = get().deliverables.find((x) => x.id === id)
          if (!d) throw new Error('Deliverable not found')
          if (d.watermark !== 'preview') guard(actorId, 'deliverable.download')
          else guard(actorId, 'view')
          set((s) => ({ deliverables: s.deliverables.map((x) => (x.id === id ? { ...x, downloads: [...x.downloads, { at: now(), by: actorId, file }] } : x)) }))
          log('deliverable', `${file} downloaded`, actorId, d.projectId, '/admin/studio/deliverables')
        },
        addDeliverableNote: (id, body, actorId) => {
          guard(actorId, 'deliverable.generate')
          if (!body.trim()) return
          set((s) => ({ deliverables: s.deliverables.map((x) => (x.id === id ? { ...x, notes: [...x.notes, { id: uid('dn'), at: now(), by: actorId, body: body.trim() }] } : x)) }))
        },

        updateSettings: (patch, actorId) => {
          guard(actorId, 'settings.edit')
          set((s) => ({ settings: { ...s.settings, ...patch } }))
          log('settings', 'Studio settings updated', actorId, undefined, '/admin/studio/settings')
        },
        setAccess: (userId, role, actorId) => {
          guard(actorId, 'access.manage')
          const team = useBusiness.getState().team
          const access = { ...get().settings.access, [userId]: role }
          const admins = team.filter((m) => studioRoleOf(m, access) === 'studio_admin')
          if (admins.length === 0) throw new Error('At least one active member must remain a Studio Administrator')
          set((s) => ({ settings: { ...s.settings, access } }))
          const member = team.find((m) => m.id === userId)
          log('access', `${member?.name ?? userId} set to ${role === 'none' ? 'no Studio access' : role.replace(/_/g, ' ')}`, actorId, undefined, '/admin/studio/settings?tab=access')
        },
        resetStudio: (actorId) => {
          guard(actorId, 'settings.edit')
          set(createStudioSeed())
        },
      }
    },
    {
      name: STUDIO_STORE_KEY,
      version: 2,
      migrate: (persisted, version) => migrateStudio(persisted, version) as unknown as StudioState,
      storage: persistentStorage,
      partialize: (s) => Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as StudioState,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<StudioData>
        return { ...current, ...p, prefs: p.prefs ?? {}, settings: { ...current.settings, ...(p.settings ?? {}), library: { featured: { ...(p.settings?.library?.featured ?? {}) } }, rules: { ...current.settings.rules, ...(p.settings?.rules ?? {}) }, delivery: { ...current.settings.delivery, ...(p.settings?.delivery ?? {}) }, watermark: { ...current.settings.watermark, ...(p.settings?.watermark ?? {}) } } }
      },
    },
  ),
)

/** Runs a store action and returns an error message instead of throwing. */
export function attempt<T>(fn: () => T): { ok: true; value: T } | { ok: false; error: string } {
  try {
    return { ok: true, value: fn() }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
