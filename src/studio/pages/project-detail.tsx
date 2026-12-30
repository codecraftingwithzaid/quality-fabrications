import * as React from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Archive, ArchiveRestore, BadgeCheck, Download, ExternalLink, FileCheck2, FileText, Fingerprint, GitCompareArrows, Lock, Paperclip, PencilRuler, Plus, ReceiptText, RotateCcw, Send, Trash2, Wallet, XCircle } from 'lucide-react'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { ConfirmDialog, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Sheet, SheetContent } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Card, CardContent, CardHeader, EmptyState } from '@/components/ui/surface'
import { DemoNote, DueText, MemberChip, Money, PageHeader, StatLine, Timeline } from '@/admin/components/bits'
import { RecordPaymentDialog } from '@/admin/components/payment-dialog'
import { useClientLookup, useCurrentUser, useTeamLookup } from '@/admin/lib/session'
import { addDaysKey, formatDate, relativeTime, todayKey } from '@/lib/dates'
import { invoiceStatusMeta, quotationStatusMeta } from '@/lib/status'
import { useAdminTitle } from '@/lib/seo'
import { formatBytes, uid } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { newOrder, orderLinesFor, orderTotals, releaseGate, watermarkFor } from '../commerce'
import { createInvoiceFromOrder, createQuotationFromOrder } from '../commerce-actions'
import { ConceptualBadge, Dimension, ModelPreview, ProjectStatusBadge, StudioGate, TEMPLATE_CATEGORY_META, metres } from '../components/ui'
import { DiffList } from '../components/diff-list'
import { TemplateThumb } from '../components/library-ui'
import { useCommercialIndex, useEffectiveStatuses, useRun, useStudioAccess } from '../hooks'
import { diffModels } from '../model/diff'
import { generate } from '../model/generate'
import { parseModel } from '../model/serialize'
import type { DesignModel } from '../model/types'
import { validateModel } from '../model/validate'
import { submitRevision } from '../revision-actions'
import { checkRevisionGeometry, generateDeliverable, loadRevisionModel, type DeliverableOptions } from '../sheets/generate'
import { downloadBlob, fileDb, modelDb, workKey } from '../store/model-db'
import { useTemplateLibrary } from '../library'
import { useStudio } from '../store/studio-store'
import type { Deliverable, DrawingProject, Revision } from '../types'

export default function DrawingProjectPage() {
  return (
    <StudioGate>
      <ProjectPage />
    </StudioGate>
  )
}

function useWorkingModel(projectId: string) {
  const [model, setModel] = React.useState<DesignModel | null>(null)
  const savedAt = useStudio((s) => s.projects.find((p) => p.id === projectId)?.modelSavedAt)
  React.useEffect(() => {
    let alive = true
    modelDb.get(workKey(projectId)).then((s) => {
      if (!alive) return
      const r = s ? parseModel(s.model) : null
      setModel(r?.ok ? r.model : null)
    })
    return () => {
      alive = false
    }
  }, [projectId, savedAt])
  return model
}

function ProjectPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const project = useStudio((s) => s.projects.find((p) => p.id === id))
  const { byId: templates } = useTemplateLibrary()
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const statuses = useEffectiveStatuses()
  const members = useTeamLookup()
  const clients = useClientLookup()
  const bizProjects = useBusiness((s) => s.projects)
  const revisions = useStudio((s) => s.revisions)
  const activity = useStudio((s) => s.activity)
  const model = useWorkingModel(id)
  const [editOpen, setEditOpen] = React.useState(false)
  const [confirm, setConfirm] = React.useState<null | 'archive' | 'delete'>(null)
  useAdminTitle(project?.title ?? 'Drawing project')
  if (!project) return <EmptyState icon={<PencilRuler />} title="Drawing project not found" description="It may have been deleted." action={<Button asChild variant="outline"><Link to="/admin/studio/projects">All drawing projects</Link></Button>} />
  const tab = params.get('tab') ?? 'overview'
  const template = project.templateId ? templates.get(project.templateId) : undefined
  const client = clients.get(project.clientId)
  const status = statuses.get(project.id) ?? project.status
  const projRevs = revisions.filter((r) => r.projectId === id).sort((a, b) => b.index - a.index)
  const approved = projRevs.some((r) => r.status === 'approved')
  const bizProject = bizProjects.find((p) => p.id === project.businessProjectId)
  return (
    <>
      <PageHeader
        back={{ to: '/admin/studio/projects', label: 'Drawing projects' }}
        title={project.title}
        description={<span className="tabular-nums">{project.number} · {client?.company ?? 'Unknown customer'}</span>}
        meta={
          <>
            <ProjectStatusBadge status={status} />
            <ConceptualBadge approved={approved} />
            {project.workingFrom && <Badge size="sm" tone="info">Revising after approval</Badge>}
          </>
        }
        actions={
          <>
            {access.can('project.edit') && project.status !== 'archived' && <Button variant="outline" onClick={() => setEditOpen(true)}>Edit details</Button>}
            {access.can('project.archive') && (project.status === 'archived' ? (
              <Button variant="outline" onClick={() => run(() => useStudio.getState().restoreProject(id, user.id), 'Project restored')}>
                <ArchiveRestore /> Restore
              </Button>
            ) : project.status === 'draft' && !projRevs.length ? (
              <Button variant="danger-outline" onClick={() => setConfirm('delete')}>
                <Trash2 /> Delete
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setConfirm('archive')}>
                <Archive /> Archive
              </Button>
            ))}
            <Button asChild>
              <Link to={`/admin/studio/editor/${id}`}>
                <PencilRuler /> {access.can('model.edit') && !['awaiting_review', 'approved', 'delivered', 'archived'].includes(project.status) ? 'Open editor' : 'View design'}
              </Link>
            </Button>
          </>
        }
      />
      <Tabs value={tab} onValueChange={(v) => setParams(v === 'overview' ? {} : { tab: v }, { replace: true })}>
        <TabsList className="mb-5 flex w-full justify-start overflow-x-auto no-scrollbar sm:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="revisions">Revisions ({projRevs.length})</TabsTrigger>
          <TabsTrigger value="commercial">Pricing & payment</TabsTrigger>
          <TabsTrigger value="deliverables">Deliverables</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <div className="grid gap-4 xl:grid-cols-12">
            <Card className="overflow-hidden xl:col-span-7">
              <div className="drafting-grid h-80 border-b border-border bg-muted/30 p-4 text-foreground/80">{model ? <ModelPreview model={model} label={`${project.title} preview`} /> : template ? <TemplateThumb template={template} detail="full" label={`${project.title} preview (from the template)`} /> : null}</div>
              <CardContent className="grid gap-4 pt-4">
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Dimension label="Length" value={project.summary.length ? metres(project.summary.length) : '—'} />
                  <Dimension label="Width" value={project.summary.width ? metres(project.summary.width) : '—'} />
                  <Dimension label="Ridge height" value={project.summary.height ? metres(project.summary.height) : '—'} />
                  <Dimension label="Parts" value={project.summary.parts.toLocaleString('en-IN')} />
                </dl>
                <p className="text-[13px] text-muted-foreground">{model ? `Working copy saved ${relativeTime(project.modelSavedAt ?? project.updatedAt)}.` : 'Not opened in the editor yet — the preview shows the template.'}</p>
              </CardContent>
            </Card>
            <div className="grid content-start gap-4 xl:col-span-5">
              <Card>
                <CardHeader title="Details" />
                <CardContent>
                  <dl className="divide-y divide-border">
                    <StatLine label="Customer" value={client ? <Link to={`/admin/clients/${client.id}`} className="hover:underline">{client.company}</Link> : '—'} />
                    <StatLine label="Business project" value={bizProject ? <Link to={`/admin/projects/${bizProject.id}`} className="hover:underline">{bizProject.name}</Link> : '—'} />
                    <StatLine label="Designer" value={<MemberChip member={members.get(project.designerId)} />} />
                    <StatLine label="Reviewer" value={<MemberChip member={members.get(project.reviewerId ?? '')} />} />
                    <StatLine label="Template" value={template ? <><Link to={`/admin/studio/templates/${template.id}`} className="hover:underline">{template.name} · v{project.templateVersion ?? template.version}</Link>{(project.templateVersion ?? 1) < template.version && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(v{template.version} available)</span>}</> : TEMPLATE_CATEGORY_META[project.category].label} />
                    <StatLine label="Due" value={<DueText date={project.dueDate} done={['delivered', 'archived'].includes(project.status)} />} />
                    <StatLine label="Created" value={`${formatDate(project.createdAt)} · ${members.get(project.createdBy)?.name ?? ''}`} />
                    <StatLine label="Updated" value={relativeTime(project.updatedAt)} />
                  </dl>
                </CardContent>
              </Card>
              <Card>
                <CardHeader title="Notes" />
                <CardContent className="grid gap-3 text-[13px]">
                  <div><p className="eyebrow mb-1 text-[10px] text-muted-foreground">Description</p><p className="whitespace-pre-line">{project.description || '—'}</p></div>
                  <div><p className="eyebrow mb-1 text-[10px] text-muted-foreground">Internal notes</p><p className="whitespace-pre-line">{project.internalNotes || '—'}</p></div>
                  <div><p className="eyebrow mb-1 text-[10px] text-muted-foreground">Customer-facing notes (printed on sheets)</p><p className="whitespace-pre-line">{project.customerNotes || '—'}</p></div>
                </CardContent>
              </Card>
              <Attachments project={project} />
            </div>
          </div>
        </TabsContent>
        <TabsContent value="revisions">
          <RevisionsTab project={project} revisions={projRevs} model={model} />
        </TabsContent>
        <TabsContent value="commercial">
          <CommercialTab project={project} />
        </TabsContent>
        <TabsContent value="deliverables">
          <DeliverablesTab project={project} revisions={projRevs} />
        </TabsContent>
        <TabsContent value="activity">
          <Card>
            <CardContent className="pt-5">
              <Timeline items={activity.filter((a) => a.projectId === id).map((a) => ({ id: a.id, type: 'project' as const, message: a.message, actorId: a.actorId, at: a.at, link: a.link }))} members={members} empty="No activity recorded for this project yet." />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <EditProjectSheet open={editOpen} onOpenChange={setEditOpen} project={project} />
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === 'delete' ? 'Delete this draft project?' : 'Archive this project?'}
        description={confirm === 'delete' ? 'The project record is removed. Its working model stays in browser storage until it is cleared.' : 'Archived projects are read-only. Revisions, orders and deliverables are kept.'}
        confirmLabel={confirm === 'delete' ? 'Delete' : 'Archive'}
        onConfirm={() => {
          if (confirm === 'delete') {
            if (run(() => useStudio.getState().deleteProject(id, user.id), 'Project deleted').ok) navigate('/admin/studio/projects')
          } else run(() => useStudio.getState().archiveProjects([id], user.id), 'Project archived')
        }}
      />
    </>
  )
}

/* ------------------------------------------------------------- Edit */
function EditProjectSheet({ open, onOpenChange, project }: { open: boolean; onOpenChange: (o: boolean) => void; project: DrawingProject }) {
  const user = useCurrentUser()
  const run = useRun()
  const team = useBusiness((s) => s.team).filter((m) => m.status === 'active')
  const bizProjects = useBusiness((s) => s.projects).filter((p) => p.clientId === project.clientId)
  const [draft, setDraft] = React.useState(project)
  React.useEffect(() => setDraft(project), [project, open])
  const f = <K extends keyof DrawingProject>(k: K, v: DrawingProject[K]) => setDraft((d) => ({ ...d, [k]: v }))
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent aria-describedby={undefined}>
        <div className="border-b border-border px-5 py-4 pr-12">
          <h2 className="font-display text-lg font-semibold">Edit project details</h2>
        </div>
        <div className="thin-scrollbar grid flex-1 content-start gap-4 overflow-y-auto p-5">
          <Field label="Drawing title" required>
            <Input value={draft.title} onChange={(e) => f('title', e.target.value)} maxLength={120} />
          </Field>
          <Field label="Related business project" optional>
            <NativeSelect value={draft.businessProjectId ?? ''} onChange={(e) => f('businessProjectId', e.target.value || undefined)}>
              <option value="">None</option>
              {bizProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Designer">
              <NativeSelect value={draft.designerId} onChange={(e) => f('designerId', e.target.value)}>
                {team.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Reviewer">
              <NativeSelect value={draft.reviewerId ?? ''} onChange={(e) => f('reviewerId', e.target.value || undefined)}>
                <option value="">Unassigned</option>
                {team.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Field label="Due date" optional>
            <Input type="date" value={draft.dueDate ?? ''} onChange={(e) => f('dueDate', e.target.value || undefined)} />
          </Field>
          <Field label="Description">
            <Textarea rows={3} value={draft.description} onChange={(e) => f('description', e.target.value)} />
          </Field>
          <Field label="Internal notes" hint="Visible to the team only.">
            <Textarea rows={3} value={draft.internalNotes} onChange={(e) => f('internalNotes', e.target.value)} />
          </Field>
          <Field label="Customer-facing notes" hint="Printed in the general notes of the drawing sheets.">
            <Textarea rows={3} value={draft.customerNotes} onChange={(e) => f('customerNotes', e.target.value)} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 border-t border-border p-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={!draft.title.trim()}
            onClick={() => {
              const { title, businessProjectId, designerId, reviewerId, dueDate, description, internalNotes, customerNotes } = draft
              if (run(() => useStudio.getState().updateProject(project.id, { title: title.trim(), businessProjectId, designerId, reviewerId, dueDate, description, internalNotes, customerNotes }, user.id), 'Project updated').ok) onOpenChange(false)
            }}
          >
            Save details
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

/* ------------------------------------------------------ Attachments */
function Attachments({ project }: { project: DrawingProject }) {
  const user = useCurrentUser()
  const access = useStudioAccess()
  const run = useRun()
  const ref = React.useRef<HTMLInputElement>(null)
  const upload = async (files: FileList) => {
    for (const file of [...files]) {
      if (file.size > 25 * 1024 * 1024) {
        toast.error(`${file.name} is larger than 25 MB`)
        continue
      }
      const key = `att:${uid('f')}`
      try {
        await fileDb.put(key, { blob: file, name: file.name, mime: file.type || 'application/octet-stream', size: file.size, createdAt: new Date().toISOString() })
        run(() => useStudio.getState().addAttachment(project.id, { id: uid('att'), name: file.name, size: file.size, mime: file.type, key, uploadedAt: new Date().toISOString(), uploadedBy: user.id }, user.id), `${file.name} attached`)
      } catch {
        toast.error(`${file.name} could not be stored (browser storage may be full)`)
      }
    }
  }
  return (
    <Card>
      <CardHeader
        title="Attachments"
        description="Site photos, client sketches, reference drawings. Stored in this browser."
        action={access.can('project.edit') && (
          <>
            <input ref={ref} type="file" multiple className="sr-only" onChange={(e) => { if (e.target.files) void upload(e.target.files); e.target.value = '' }} />
            <Button size="sm" variant="outline" onClick={() => ref.current?.click()}><Paperclip /> Attach</Button>
          </>
        )}
      />
      <CardContent>
        {project.attachments.length ? (
          <ul className="grid divide-y divide-border">
            {project.attachments.map((a) => (
              <li key={a.id} className="flex items-center gap-2 py-2 text-[13px]">
                <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                <span className="text-xs text-muted-foreground">{formatBytes(a.size)}</span>
                <Button size="icon-xs" variant="ghost" aria-label={`Download ${a.name}`} onClick={async () => { const f = await fileDb.get(a.key); if (f) downloadBlob(f.blob, a.name); else toast.error('The file is not in this browser storage') }}><Download /></Button>
                {access.can('project.edit') && <Button size="icon-xs" variant="ghost" aria-label={`Remove ${a.name}`} onClick={() => { run(() => useStudio.getState().removeAttachment(project.id, a.id, user.id), 'Attachment removed'); void fileDb.delete(a.key) }}><Trash2 /></Button>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-3 text-[13px] text-muted-foreground">No attachments.</p>
        )}
      </CardContent>
    </Card>
  )
}

/* -------------------------------------------------------- Revisions */
const REV_META: Record<Revision['status'], { label: string; tone: 'warning' | 'success' | 'danger' | 'muted' }> = { submitted: { label: 'Awaiting review', tone: 'warning' }, approved: { label: 'Approved', tone: 'success' }, changes_requested: { label: 'Changes requested', tone: 'danger' }, superseded: { label: 'Superseded', tone: 'muted' } }

function RevisionsTab({ project, revisions, model }: { project: DrawingProject; revisions: Revision[]; model: DesignModel | null }) {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const members = useTeamLookup()
  const materials = useStudio((s) => s.materials)
  const rules = useStudio((s) => s.settings.rules)
  const [review, setReview] = React.useState<Revision | null>(null)
  const [compare, setCompare] = React.useState<{ title: string; diff: ReturnType<typeof diffModels> } | null>(null)
  const [submit, setSubmit] = React.useState(false)
  const [description, setDescription] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const issuesOf = (m: DesignModel) => validateModel(m, generate(m), { materials: new Map(materials.map((x) => [x.id, x.status])), rules })
  const workingErrors = model ? issuesOf(model).filter((i) => i.severity === 'error').length : 0
  const verify = async (r: Revision) => {
    try {
      await loadRevisionModel(r)
      toast.success(`Revision ${r.label} is intact`, { description: `SHA-256 ${r.hash.slice(0, 16)}… matches the stored snapshot.` })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Integrity check failed')
    }
  }
  const diff = async (r: Revision) => {
    try {
      const m = await loadRevisionModel(r)
      const prev = revisions.find((x) => x.index < r.index)
      if (prev) setCompare({ title: `Rev ${prev.label} → Rev ${r.label}`, diff: diffModels(await loadRevisionModel(prev), m) })
      else if (model) setCompare({ title: `Rev ${r.label} → working copy`, diff: diffModels(m, model) })
      else toast.info('Nothing to compare with yet')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Compare failed')
    }
  }
  const restore = async (r: Revision) => {
    try {
      const m = await loadRevisionModel(r)
      await modelDb.put(workKey(project.id), { model: structuredClone(m), savedAt: new Date().toISOString(), savedBy: user.id })
      useStudio.getState().log('revision', `Working copy restored from revision ${r.label}`, user.id, project.id)
      toast.success(`Working copy restored from revision ${r.label}`, { description: 'The revision itself is unchanged.' })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Restore failed')
    }
  }
  const doSubmit = async () => {
    if (!model) return
    setBusy(true)
    try {
      const r = await submitRevision({ project, model, description, notes, actorId: user.id, errors: workingErrors })
      toast.success(`Revision ${r.label} submitted for review`)
      setSubmit(false)
      setDescription('')
      setNotes('')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Submission failed')
    } finally {
      setBusy(false)
    }
  }
  const canSubmit = access.can('review.submit') && model && !['awaiting_review', 'archived', 'approved', 'delivered'].includes(project.status)
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader title="Revisions" description="Each submitted revision is a frozen snapshot with a SHA-256 fingerprint. Approved or delivered revisions are never overwritten." action={canSubmit && <Button size="sm" onClick={() => setSubmit(true)} disabled={workingErrors > 0}><Send /> Submit working copy</Button>} />
        <CardContent>
          {workingErrors > 0 && canSubmit && <p className="mb-3 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">The working copy has {workingErrors} validation error{workingErrors === 1 ? '' : 's'}. Open the editor and run Validate design.</p>}
          {revisions.length ? (
            <ol className="grid gap-3">
              {revisions.map((r) => (
                <li key={r.id} className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                  <span className="grid size-11 place-items-center rounded-md bg-muted font-display text-lg font-bold">{r.label}</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{r.description}</p>
                      <Badge size="sm" tone={REV_META[r.status].tone}>{REV_META[r.status].label}</Badge>
                      {r.delivered && <Badge size="sm">Delivered</Badge>}
                    </div>
                    <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                      {members.get(r.authorId)?.name} · {formatDate(r.createdAt, 'datetime')} · {metres(r.summary.length)} × {metres(r.summary.width)} · {r.summary.parts} parts
                    </p>
                    {r.notes && <p className="mt-1 text-[13px]">{r.notes}</p>}
                    {r.reviewedAt && <p className="mt-1 text-[13px]"><span className="font-semibold">{members.get(r.reviewerId ?? '')?.name}:</span> {r.reviewComment || (r.status === 'approved' ? 'Approved' : '')} <span className="text-muted-foreground">({relativeTime(r.reviewedAt)})</span></p>}
                    <p className="mt-1 flex items-center gap-1 font-mono text-[11px] text-subtle-foreground"><Fingerprint className="size-3" aria-hidden /> {r.hash.slice(0, 24)}…</p>
                  </div>
                  <div className="flex flex-wrap items-start gap-1.5 sm:justify-end">
                    {r.status === 'submitted' && access.can('review.decide') && <Button size="sm" onClick={() => setReview(r)}><BadgeCheck /> Review</Button>}
                    <Button size="sm" variant="outline" onClick={() => diff(r)}><GitCompareArrows /> Compare</Button>
                    <Button size="sm" variant="ghost" onClick={() => verify(r)}><Fingerprint /> Verify</Button>
                    {access.can('model.edit') && ['in_progress', 'changes_requested', 'draft'].includes(project.status) && <Button size="sm" variant="ghost" onClick={() => restore(r)}><RotateCcw /> Restore to working copy</Button>}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState className="py-10" icon={<FileCheck2 />} title="No revisions yet" description="When the design is ready, submit the working copy for review. The reviewer approves it or asks for changes." />
          )}
        </CardContent>
      </Card>
      {compare && (
        <Card>
          <CardHeader title={compare.title} action={<Button size="xs" variant="ghost" onClick={() => setCompare(null)}>Close</Button>} />
          <CardContent><DiffList diff={compare.diff} /></CardContent>
        </Card>
      )}
      {review && <ReviewDialog revision={review} project={project} onClose={() => setReview(null)} issuesOf={issuesOf} />}
      <Dialog open={submit} onOpenChange={setSubmit}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit for review</DialogTitle>
            <DialogDescription>The current working copy is frozen as the next revision.</DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-4">
            <Field label="What changed" required>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="First issue" maxLength={140} />
            </Field>
            <Field label="Notes for the reviewer" optional>
              <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubmit(false)}>Cancel</Button>
            <Button onClick={doSubmit} loading={busy} disabled={busy || !description.trim()}>Submit revision</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function ReviewDialog({ revision, project, onClose, issuesOf }: { revision: Revision; project: DrawingProject; onClose: () => void; issuesOf: (m: DesignModel) => ReturnType<typeof validateModel> }) {
  const user = useCurrentUser()
  const run = useRun()
  const [comment, setComment] = React.useState('')
  const [issues, setIssues] = React.useState<ReturnType<typeof validateModel> | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  React.useEffect(() => {
    loadRevisionModel(revision).then((m) => setIssues(issuesOf(m))).catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }, [revision]) // eslint-disable-line react-hooks/exhaustive-deps
  const errors = issues?.filter((i) => i.severity === 'error').length ?? 0
  const warnings = issues?.filter((i) => i.severity === 'warning').length ?? 0
  const decide = (d: 'approved' | 'changes_requested') => {
    if (run(() => useStudio.getState().decideRevision(revision.id, d, comment, user.id, { errors, warnings }), d === 'approved' ? `Revision ${revision.label} approved` : 'Changes requested').ok) onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Review revision {revision.label} — {project.number}</DialogTitle>
          <DialogDescription>Approval is an internal check of the drawing. It is not a structural design or certification.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          {error && <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p>}
          {issues && (
            <div className="grid gap-2">
              <div className="flex gap-2"><Badge tone={errors ? 'danger' : 'success'} size="sm">{errors} errors</Badge><Badge tone={warnings ? 'warning' : 'neutral'} size="sm">{warnings} warnings</Badge></div>
              <ul className="thin-scrollbar grid max-h-48 gap-1 overflow-y-auto">
                {issues.filter((i) => i.severity !== 'info').map((i) => (
                  <li key={i.id} className={i.severity === 'error' ? 'text-[12.5px] text-danger' : 'text-[12.5px] text-warning'}>• {i.message}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[13px]">{revision.description}{revision.notes ? ` — ${revision.notes}` : ''}</p>
          <Field label="Comment" hint="Required when requesting changes.">
            <Textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
          <Link to={`/admin/studio/editor/${project.id}`} className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline">
            <ExternalLink className="size-3.5" /> Open the design (read-only while under review)
          </Link>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="danger-outline" onClick={() => decide('changes_requested')} disabled={!!error}><XCircle /> Request changes</Button>
          <Button onClick={() => decide('approved')} disabled={!!error || !issues || errors > 0}><BadgeCheck /> Approve</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------ Commercial */
function CommercialTab({ project }: { project: DrawingProject }) {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const packages = useStudio((s) => s.packages).filter((p) => p.status === 'active')
  const orders = useStudio((s) => s.orders).filter((o) => o.projectId === project.id)
  const settings = useStudio((s) => s.settings)
  const clients = useClientLookup()
  const index = useCommercialIndex()
  const cs = index(project.id)
  const navigate = useNavigate()
  const client = clients.get(project.clientId)
  const [pkgId, setPkgId] = React.useState(packages[1]?.id ?? packages[0]?.id ?? '')
  const [extra, setExtra] = React.useState(0)
  const [rush, setRush] = React.useState(false)
  const [custom, setCustom] = React.useState(0)
  const [discount, setDiscount] = React.useState(0)
  const [payOpen, setPayOpen] = React.useState(false)
  const pkg = packages.find((p) => p.id === pkgId)
  const active = cs.order
  const draftLines = pkg ? orderLinesFor(pkg, { extraRevisions: extra, rush, customPrice: custom }) : []
  const draftTotals = orderTotals({ lines: draftLines, discountPct: discount, taxPct: pkg?.pricing.taxPct ?? 18 }, client)
  const activeTotals = active ? orderTotals(active, client) : null
  const create = () => {
    if (!pkg) return
    if (pkg.pricing.mode === 'custom' && !(custom > 0)) return toast.error('Enter the agreed price for the custom package')
    const o = newOrder(project, pkg, user.id, { extraRevisions: extra, rush, customPrice: custom, discountPct: discount })
    run(() => useStudio.getState().saveOrder(o, user.id), 'Drawing order created')
  }
  return (
    <div className="grid gap-4 xl:grid-cols-12">
      <Card className="xl:col-span-7">
        <CardHeader title="Drawing order" description="Prices come from Drawing Packages & Pricing. The order becomes a normal quotation or invoice in Sales and Finance." />
        <CardContent className="grid gap-4">
          {active ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">{active.packageName}</p>
                <Badge size="sm" tone={active.status === 'approved' ? 'success' : 'muted'}>{active.status === 'approved' ? 'Proposal approved' : 'Draft proposal'}</Badge>
                {active.rush && <Badge size="sm" tone="warning">Rush</Badge>}
              </div>
              <table className="w-full text-[13px]">
                <tbody>
                  {active.lines.map((l) => (
                    <tr key={l.id} className="border-b border-border">
                      <td className="py-2 pr-3"><p className="font-medium">{l.label}</p><p className="text-xs text-muted-foreground">{l.description}</p></td>
                      <td className="py-2 pr-3 text-right tabular-nums">{l.qty} ×</td>
                      <td className="py-2 text-right tabular-nums"><Money value={l.rate} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {activeTotals && (
                <dl className="ml-auto grid w-full max-w-xs gap-1 text-[13px]">
                  <StatLine label="Taxable" value={<Money value={activeTotals.taxable} />} />
                  {activeTotals.interstate ? <StatLine label="IGST" value={<Money value={activeTotals.igst} />} /> : <><StatLine label="CGST" value={<Money value={activeTotals.cgst} />} /><StatLine label="SGST" value={<Money value={activeTotals.sgst} />} /></>}
                  <StatLine label="Total" value={<Money value={activeTotals.grandTotal} className="font-display text-base" />} />
                </dl>
              )}
              {access.can('commerce.manage') && (
                <div className="flex flex-wrap gap-2">
                  {active.status === 'draft' && <Button onClick={() => run(() => useStudio.getState().approveOrder(active.id, user.id), 'Proposal approved')}><BadgeCheck /> Approve proposal</Button>}
                  {active.status === 'approved' && !cs.quotation && !cs.invoice && (
                    <>
                      <Button onClick={() => { const q = run(() => createQuotationFromOrder(active.id, user.id)).value; if (q) { toast.success(`Quotation ${q.number} created`); navigate(`/admin/quotations/${q.id}`) } }}><FileText /> Create quotation</Button>
                      <Button variant="outline" onClick={() => { const inv = run(() => createInvoiceFromOrder(active.id, user.id)).value; if (inv) { toast.success(`Invoice ${inv.number} created`); navigate(`/admin/invoices/${inv.id}`) } }}><ReceiptText /> Invoice directly</Button>
                    </>
                  )}
                  {cs.quotation && !cs.invoice && cs.quotationStatus !== 'declined' && <Button variant="outline" onClick={() => { const inv = run(() => createInvoiceFromOrder(active.id, user.id)).value; if (inv) navigate(`/admin/invoices/${inv.id}`) }}><ReceiptText /> Convert quotation to invoice</Button>}
                  {!active.invoiceId && !cs.invoice && <Button variant="ghost" onClick={() => run(() => useStudio.getState().cancelOrder(active.id, user.id), 'Order cancelled')}>Cancel order</Button>}
                </div>
              )}
            </>
          ) : access.can('commerce.manage') ? (
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Package">
                  <NativeSelect value={pkgId} onChange={(e) => setPkgId(e.target.value)}>
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}{p.pricing.mode === 'fixed' ? ` — ₹${p.pricing.price.toLocaleString('en-IN')}` : ' — custom price'}</option>
                    ))}
                  </NativeSelect>
                </Field>
                {pkg?.pricing.mode === 'custom' && (
                  <Field label="Agreed price (₹)">
                    <Input type="number" min={0} value={custom || ''} onChange={(e) => setCustom(Number(e.target.value))} />
                  </Field>
                )}
                <Field label="Extra revisions" hint={pkg ? `${pkg.includedRevisions} included · ₹${pkg.pricing.revisionCharge.toLocaleString('en-IN')} each extra` : undefined}>
                  <Input type="number" min={0} max={20} value={extra} onChange={(e) => setExtra(Math.max(0, Math.round(Number(e.target.value))))} />
                </Field>
                <Field label="Discount (%)">
                  <Input type="number" min={0} max={100} value={discount} onChange={(e) => setDiscount(Math.min(100, Math.max(0, Number(e.target.value))))} />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-[13px] font-medium"><Switch checked={rush} onCheckedChange={setRush} /> Priority turnaround ({pkg?.pricing.rushPct ?? 0}% surcharge)</label>
              <p className="text-[13px]">Estimated total <Money value={draftTotals.grandTotal} className="font-semibold" /> incl. GST ({draftTotals.interstate ? 'IGST' : 'CGST + SGST'}) for {client?.company}.</p>
              <div><Button onClick={create} disabled={!pkg}><Plus /> Create drawing order</Button></div>
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground">No drawing order yet. Sales creates one from a drawing package.</p>
          )}
          {orders.filter((o) => o.status === 'cancelled').length > 0 && <p className="text-xs text-muted-foreground">{orders.filter((o) => o.status === 'cancelled').length} cancelled order(s) kept for the record.</p>}
        </CardContent>
      </Card>
      <div className="grid content-start gap-4 xl:col-span-5">
        <Card>
          <CardHeader title="Quotation & invoice" description="Live status from Sales and Finance." />
          <CardContent>
            <dl className="divide-y divide-border">
              <StatLine label="Quotation" value={cs.quotation ? <span className="flex items-center gap-2"><Link to={`/admin/quotations/${cs.quotation.id}`} className="tabular-nums hover:underline">{cs.quotation.number}</Link>{cs.quotationStatus && <StatusBadge meta={quotationStatusMeta[cs.quotationStatus]} size="sm" />}</span> : '—'} />
              <StatLine label="Invoice" value={cs.invoice ? <span className="flex items-center gap-2"><Link to={`/admin/invoices/${cs.invoice.invoice.id}`} className="tabular-nums hover:underline">{cs.invoice.invoice.number}</Link><StatusBadge meta={invoiceStatusMeta[cs.invoice.status]} size="sm" /></span> : '—'} />
              <StatLine label="Paid" value={<Money value={cs.paidAmount} />} />
              <StatLine label="Balance" value={<Money value={cs.balance} />} />
            </dl>
            {cs.invoice && cs.invoice.status !== 'draft' && !cs.paid && access.can('commerce.manage') && (
              <Button className="mt-3" variant="outline" size="sm" onClick={() => setPayOpen(true)}><Wallet /> Record payment</Button>
            )}
            {cs.invoice?.status === 'draft' && <p className="mt-3 text-[12.5px] text-muted-foreground">Issue the invoice in Invoices before recording payments.</p>}
          </CardContent>
        </Card>
        <DemoNote>No payment gateway is connected. Payments are recorded by hand in Payments, exactly as for fabrication invoices. Settings: SAC/HSN code {settings.sacCode || 'not set'}.</DemoNote>
      </div>
      <RecordPaymentDialog open={payOpen} onOpenChange={setPayOpen} invoiceId={cs.invoice?.invoice.id} />
    </div>
  )
}

/* ---------------------------------------------------- Deliverables */
function DeliverablesTab({ project, revisions }: { project: DrawingProject; revisions: Revision[] }) {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const settings = useStudio((s) => s.settings)
  const deliverables = useStudio((s) => s.deliverables).filter((d) => d.projectId === project.id)
  const index = useCommercialIndex()
  const cs = index(project.id)
  const gate = releaseGate(revisions, cs, settings.delivery)
  const candidates = revisions.filter((r) => r.status !== 'superseded')
  const [revId, setRevId] = React.useState(gate.approved?.id ?? candidates[0]?.id ?? '')
  const [opts, setOpts] = React.useState<DeliverableOptions>({ pdf: true, dxf: true, png: false, model: false, bundle: true })
  const [mode, setMode] = React.useState<'preview' | 'release'>(gate.ok ? 'release' : 'preview')
  const [override, setOverride] = React.useState('')
  const [progress, setProgress] = React.useState<string | null>(null)
  const rev = revisions.find((r) => r.id === revId)
  const [geometry, setGeometry] = React.useState<'checking' | 'same' | 'changed' | 'unchecked' | 'error'>('checking')
  React.useEffect(() => {
    if (!rev) return
    let alive = true
    setGeometry('checking')
    checkRevisionGeometry(rev).then((g) => alive && setGeometry(g), () => alive && setGeometry('error'))
    return () => {
      alive = false
    }
  }, [rev?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const drift = geometry === 'changed'
  const blocked = !gate.ok || drift
  const canClean = access.can('deliverable.download') || access.can('deliverable.release')
  const wm = mode === 'preview' || !canClean ? 'preview' : watermarkFor(!blocked || (override.trim().length >= 10 && access.can('deliverable.override')) ? { ...gate, ok: true } : { ...gate, ok: false }, settings.watermark.paidPolicy, 'release')
  const generateNow = async () => {
    if (!rev) return toast.error('Choose a revision')
    setProgress('Starting…')
    try {
      const d = await generateDeliverable({ project, revision: rev, options: opts, watermark: wm, actorId: user.id, override: blocked && wm !== 'preview' ? override : undefined, onProgress: setProgress })
      toast.success(`${d.title} generated`, { description: `${d.files.length} file${d.files.length === 1 ? '' : 's'} stored in this browser.` })
      setOverride('')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Generation failed')
    } finally {
      setProgress(null)
    }
  }
  return (
    <div className="grid gap-4 xl:grid-cols-12">
      <Card className="xl:col-span-5">
        <CardHeader title="Generate deliverable" description="Files are built from a frozen revision, never from the working copy." />
        <CardContent className="grid gap-4">
          <div className={gate.ok ? 'rounded-md bg-success-soft px-3 py-2 text-[13px] text-success' : 'rounded-md bg-warning-soft px-3 py-2 text-[13px] text-warning'}>
            <p className="flex items-center gap-1.5 font-semibold">{gate.ok ? <BadgeCheck className="size-4" /> : <Lock className="size-4" />} {gate.ok ? 'Release gate open: approved and paid' : 'Release gate closed — previews are watermarked'}</p>
            {!gate.ok && <ul className="mt-1 list-disc pl-5">{gate.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
          </div>
          {rev && (
            <p className={drift ? 'rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger' : 'text-[12.5px] text-muted-foreground'} role={drift ? 'alert' : 'status'}>
              {geometry === 'checking' ? `Checking the geometry of revision ${rev.label}…` : geometry === 'same' ? `Geometry check: revision ${rev.label} regenerates exactly as reviewed.` : geometry === 'unchecked' ? `Geometry check not available: revision ${rev.label} was submitted before geometry fingerprints were recorded.` : geometry === 'error' ? `Revision ${rev.label} could not be checked. Its snapshot may be missing from this browser.` : `Revision ${rev.label} regenerates differently from the geometry that was reviewed, because a Studio generator changed. Release sets are blocked until a new revision is reviewed, or an administrator overrides with a reason.`}
            </p>
          )}
          {!candidates.length ? (
            <p className="text-[13px] text-muted-foreground">Submit a revision first (Revisions tab).</p>
          ) : (
            <>
              <Field label="Revision">
                <NativeSelect value={revId} onChange={(e) => setRevId(e.target.value)}>
                  {candidates.map((r) => (
                    <option key={r.id} value={r.id}>Rev {r.label} — {REV_META[r.status].label} — {r.description}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Output">
                <NativeSelect value={mode} onChange={(e) => setMode(e.target.value as 'preview' | 'release')}>
                  <option value="preview">Concept preview (watermarked)</option>
                  <option value="release" disabled={!canClean}>Release set (unwatermarked when the gate is open)</option>
                </NativeSelect>
              </Field>
              <fieldset className="grid gap-2 text-[13px]">
                <legend className="mb-1 text-[13px] font-semibold">Files</legend>
                {([['pdf', 'Vector PDF drawing set'], ['dxf', 'DXF views (zip)'], ['png', 'Sheet images, 150 dpi (zip)'], ['model', 'Model files: JSON, STL, GLB (release only)'], ['bundle', 'Customer package (zip of everything)']] as const).map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2">
                    <Checkbox checked={opts[k]} onCheckedChange={(v) => setOpts((o) => ({ ...o, [k]: !!v }))} disabled={k === 'model' && wm === 'preview'} /> {label}
                  </label>
                ))}
              </fieldset>
              {mode === 'release' && blocked && access.can('deliverable.override') && settings.delivery.allowOverride && (
                <Field label="Override reason (administrators only)" hint={drift ? "Required to release geometry that changed after review. It is written to the audit log." : "Required to release without approval or payment. It is written to the audit log."}>
                  <Textarea rows={2} value={override} onChange={(e) => setOverride(e.target.value)} placeholder="Example: payment received by cheque, pending clearance" />
                </Field>
              )}
              <p className="text-[12.5px] text-muted-foreground">Watermark for this run: <span className="font-semibold text-foreground">{wm === 'preview' ? 'Concept preview' : wm === 'company' ? 'Company mark' : 'None'}</span></p>
              <Button onClick={generateNow} loading={!!progress} disabled={!!progress || !access.can('deliverable.generate') || !rev}>{progress ?? 'Generate files'}</Button>
            </>
          )}
        </CardContent>
      </Card>
      <Card className="xl:col-span-7">
        <CardHeader title="Deliverables for this project" action={<Button size="sm" variant="ghost" asChild><Link to="/admin/studio/deliverables">All deliverables</Link></Button>} />
        <CardContent>{deliverables.length ? <DeliverableList items={deliverables} /> : <EmptyState className="py-10" icon={<FileText />} title="Nothing generated yet" description="Generated files appear here and can be released to the customer." />}</CardContent>
      </Card>
    </div>
  )
}

export function DeliverableList({ items, showProject }: { items: Deliverable[]; showProject?: boolean }) {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const members = useTeamLookup()
  const projects = useStudio((s) => s.projects)
  const settings = useStudio((s) => s.settings)
  const [release, setRelease] = React.useState<Deliverable | null>(null)
  const [noteFor, setNoteFor] = React.useState<string | null>(null)
  const [note, setNote] = React.useState('')
  const today = todayKey()
  const download = async (d: Deliverable, f: Deliverable['files'][number]) => {
    const expired = d.state === 'released' && d.expiresAt && d.expiresAt < today
    if (d.watermark !== 'preview' && !access.can('deliverable.download')) return toast.error('Your Studio role cannot download unwatermarked files')
    if (d.state === 'revoked') return toast.error('This deliverable was revoked')
    if (expired) return toast.error(`Download expired on ${formatDate(d.expiresAt)}`)
    if (d.state === 'released' && !d.allowDownload) return toast.error('Downloads are disabled for this release')
    const file = await fileDb.get(f.key)
    if (!file) return toast.error('The file is not in this browser storage')
    if (!run(() => useStudio.getState().recordDownload(d.id, f.name, user.id)).ok) return
    downloadBlob(file.blob, f.name)
  }
  return (
    <ul className="grid gap-3">
      {items.map((d) => {
        const p = projects.find((x) => x.id === d.projectId)
        const expired = d.state === 'released' && !!d.expiresAt && d.expiresAt < today
        const state = d.state === 'revoked' ? { label: 'Revoked', tone: 'danger' as const } : expired ? { label: 'Expired', tone: 'muted' as const } : d.state === 'released' ? { label: 'Released', tone: 'success' as const } : { label: 'Generated', tone: 'info' as const }
        return (
          <li key={d.id} className="rounded-lg border border-border p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{d.title}{showProject && p ? <span className="font-normal text-muted-foreground"> · <Link to={`/admin/studio/projects/${p.id}?tab=deliverables`} className="hover:underline">{p.number}</Link></span> : null}</p>
                <p className="text-[12.5px] text-muted-foreground">{members.get(d.createdBy)?.name} · {relativeTime(d.createdAt)}{d.releasedAt ? ` · released ${formatDate(d.releasedAt)}${d.recipient ? ` to ${d.recipient}` : ''}` : ''}{d.expiresAt ? ` · expires ${formatDate(d.expiresAt)}` : ''}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge size="sm" tone={state.tone}>{state.label}</Badge>
                <Badge size="sm" tone={d.watermark === 'preview' ? 'warning' : 'success'}>{d.watermark === 'preview' ? 'Watermarked' : d.watermark === 'company' ? 'Company mark' : 'Clean'}</Badge>
                {d.override && <Badge size="sm" tone="danger" dot title={d.override.reason}>Override</Badge>}
                {d.geometry === 'changed' && <Badge size="sm" tone="danger" title="The regenerated geometry differed from the reviewed revision">Geometry changed after review</Badge>}
              </div>
            </div>
            <ul className="mt-3 grid gap-1">
              {d.files.map((f) => (
                <li key={f.key} className="flex items-center gap-2 text-[13px]">
                  <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  <span className="text-xs text-muted-foreground">{formatBytes(f.size)}</span>
                  <Button size="icon-xs" variant="ghost" aria-label={`Download ${f.name}`} onClick={() => download(d, f)}><Download /></Button>
                </li>
              ))}
            </ul>
            {d.override && <p className="mt-2 text-[12px] text-danger">Override by {members.get(d.override.by)?.name}: {d.override.reason}</p>}
            {d.notes.length > 0 && <ul className="mt-2 grid gap-1 text-[12.5px]">{d.notes.map((n) => <li key={n.id}><span className="font-semibold">{members.get(n.by)?.name}:</span> {n.body} <span className="text-muted-foreground">({relativeTime(n.at)})</span></li>)}</ul>}
            <p className="mt-2 text-[11.5px] text-muted-foreground">{d.downloads.length} download{d.downloads.length === 1 ? '' : 's'}{d.downloads.length ? ` · last ${relativeTime(d.downloads[d.downloads.length - 1]!.at)}` : ''}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {d.state === 'generated' && access.can('deliverable.release') && <Button size="sm" onClick={() => setRelease(d)}><Send /> Release</Button>}
              {d.state === 'released' && access.can('deliverable.release') && <Button size="sm" variant="danger-outline" onClick={() => run(() => useStudio.getState().revokeDeliverable(d.id, user.id), 'Deliverable revoked')}>Revoke</Button>}
              {access.can('deliverable.generate') && <Button size="sm" variant="ghost" onClick={() => { setNoteFor(d.id); setNote('') }}>Add note</Button>}
            </div>
            {noteFor === d.id && (
              <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); run(() => useStudio.getState().addDeliverableNote(d.id, note, user.id)); setNoteFor(null) }}>
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Communication note, e.g. emailed to the client on…" className="h-8 text-[13px]" autoFocus />
                <Button size="sm" type="submit" disabled={!note.trim()}>Save</Button>
              </form>
            )}
          </li>
        )
      })}
      {release && <ReleaseDialog d={release} onClose={() => setRelease(null)} expiryDays={settings.delivery.expiryDays} />}
    </ul>
  )
}

function ReleaseDialog({ d, onClose, expiryDays }: { d: Deliverable; onClose: () => void; expiryDays: number }) {
  const user = useCurrentUser()
  const run = useRun()
  const access = useStudioAccess()
  const project = useStudio((s) => s.projects.find((p) => p.id === d.projectId))
  const clients = useClientLookup()
  const client = project ? clients.get(project.clientId) : undefined
  const [expires, setExpires] = React.useState(addDaysKey(todayKey(), expiryDays))
  const [allow, setAllow] = React.useState(true)
  const [recipient, setRecipient] = React.useState(client?.email ?? '')
  const [override, setOverride] = React.useState('')
  const go = () => {
    const released = run(() => useStudio.getState().releaseDeliverable(d.id, { expiresAt: expires || undefined, allowDownload: allow, recipient: recipient || undefined, override: override || undefined }, user.id), 'Deliverable released')
    if (!released.ok) return
    if (project && d.watermark !== 'preview') {
      useBusiness.getState().addDocuments(d.files.filter((f) => f.kind === 'pdf' || f.name.endsWith('package.zip')).map((f) => ({ name: `${f.name} (Design Studio)`, kind: 'Drawing' as const, size: f.size, mime: f.mime, uploadedAt: new Date().toISOString(), uploadedBy: user.id, clientId: project.clientId, projectId: project.businessProjectId, studioPath: `/admin/studio/projects/${project.id}?tab=deliverables` })))
    }
    onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Release {d.title}</DialogTitle>
          <DialogDescription>Releases are recorded here. Send the files yourself (email or messaging): this build has no server to host sharing links.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <Field label="Recipient" optional>
            <Input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="name@company.com" />
          </Field>
          <Field label="Download allowed until" hint="After this date the console blocks further downloads of this release.">
            <Input type="date" min={todayKey()} value={expires} onChange={(e) => setExpires(e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-[13px] font-medium"><Switch checked={allow} onCheckedChange={setAllow} /> Allow downloads</label>
          {d.watermark !== 'preview' && !d.override && access.can('deliverable.override') && (
            <Field label="Override reason" optional hint="Only needed if the release gate has closed since generation (for example a payment was deleted).">
              <Input value={override} onChange={(e) => setOverride(e.target.value)} />
            </Field>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={go}><Send /> Release</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

