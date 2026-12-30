import * as React from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { CircleAlert, CircleCheck, FileUp, GitCompareArrows, Info, RotateCcw, Send, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/controls'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Sheet, SheetContent } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { useCurrentUser, useTeamLookup } from '@/admin/lib/session'
import { formatDate, relativeTime } from '@/lib/dates'
import { cn, uid } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { TEMPLATE_CATEGORY_META } from '../components/ui'
import { useStudioAccess } from '../hooks'
import { makeArc, makeCylinder, makeMember, makePrism } from '../model/components'
import { defaultStructure } from '../model/defaults'
import { diffModels, type ModelDiff } from '../model/diff'
import { parseModel } from '../model/serialize'
import type { DesignModel, Element, Issue, V2 } from '../model/types'
import { BASIS, isPlanView, projectionOf, unproj, workPlane } from '../model/views'
import { createProjectWithModel } from '../project-factory'
import { submitRevision } from '../revision-actions'
import { parseDxf } from '../sheets/dxf'
import { useEditor } from '../store/editor-store'
import { modelDb } from '../store/model-db'
import { useStudio } from '../store/studio-store'
import { TEMPLATE_CATEGORIES, type DrawingProject, type TemplateCategory } from '../types'
import { useValidation } from './state'

/* -------------------------------------------------------------- Save as */
export function SaveAsDialog({ open, onOpenChange, project }: { open: boolean; onOpenChange: (o: boolean) => void; project: DrawingProject }) {
  const navigate = useNavigate()
  const user = useCurrentUser()
  const access = useStudioAccess()
  const clients = useBusiness((s) => s.clients)
  const [kind, setKind] = React.useState<'project' | 'template'>('project')
  const [title, setTitle] = React.useState(`${project.title} (copy)`)
  const [clientId, setClientId] = React.useState(project.clientId)
  const [category, setCategory] = React.useState<TemplateCategory>(project.category)
  const [description, setDescription] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const submit = async () => {
    const model = useEditor.getState().model
    if (!model || !title.trim()) return
    setBusy(true)
    try {
      if (kind === 'project') {
        const copy: DesignModel = { ...structuredClone(model), meta: { ...model.meta, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } }
        const p = await createProjectWithModel({ title: title.trim(), clientId, category: project.category, templateId: project.templateId, templateVersion: project.templateVersion, designerId: user.id, reviewerId: project.reviewerId, description: `Copied from ${project.number}.` }, copy, user.id)
        toast.success(`${p.number} created from this design`)
        onOpenChange(false)
        navigate(`/admin/studio/editor/${p.id}`)
      } else {
        const s = model.structure ?? defaultStructure()
        const span = (v: number): [number, number] => [Math.round(v * 0.6), Math.round(v * 1.5)]
        const id = uid('tpl')
        const now = new Date().toISOString()
        useStudio.getState().saveTemplate({ id, name: title.trim(), category, description: description || `Created from ${project.number}.`, status: 'draft', version: 1, authorId: user.id, createdAt: now, updatedAt: now, params: structuredClone(s), ranges: { length: span(s.length), width: span(s.width), eaveHeight: span(s.eaveHeight), bays: [Math.max(1, s.bays - 3), s.bays + 5], pitch: [Math.max(0, s.roof.pitch - 5), s.roof.pitch + 10] }, roofOptions: [s.roof.type], presets: {}, configurations: [], elements: structuredClone(model.elements.filter((e) => e.kind === 'opening' || e.category !== 'custom')), sourceProjectId: project.id }, user.id)
        toast.success('Template saved as a draft', { description: 'Review its ranges and publish it from the Template Library.', action: { label: 'Open', onClick: () => navigate(`/admin/studio/templates/${id}`) } })
        onOpenChange(false)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Save as</DialogTitle>
          <DialogDescription>Copy this design into a new drawing project, or turn it into a reusable template.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <Segmented ariaLabel="Save as" value={kind} onValueChange={setKind} options={[{ value: 'project', label: 'New drawing project' }, { value: 'template', label: 'Template' }]} />
          <Field label={kind === 'project' ? 'Drawing title' : 'Template name'} required>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
          </Field>
          {kind === 'project' ? (
            <Field label="Customer">
              <NativeSelect value={clientId} onChange={(e) => setClientId(e.target.value)}>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          ) : (
            <>
              <Field label="Category">
                <NativeSelect value={category} onChange={(e) => setCategory(e.target.value as TemplateCategory)}>
                  {TEMPLATE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {TEMPLATE_CATEGORY_META[c].label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Description" optional>
                <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
              </Field>
              {!access.can('template.edit') && <p className="text-[13px] text-danger">Your Studio role cannot create templates.</p>}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy} disabled={busy || !title.trim() || (kind === 'template' ? !access.can('template.edit') : !access.can('project.create'))}>
            {kind === 'project' ? 'Create project' : 'Save template'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* -------------------------------------------------------------- History */
export function DiffList({ diff }: { diff: ModelDiff }) {
  if (diff.same) return <p className="text-[13px] text-muted-foreground">No differences.</p>
  return (
    <div className="grid gap-3 text-[12.5px]">
      {diff.params.length > 0 && (
        <table className="w-full">
          <thead>
            <tr className="text-left text-[11px] text-muted-foreground uppercase">
              <th className="py-1 font-semibold">Parameter</th>
              <th className="py-1 font-semibold">Before</th>
              <th className="py-1 font-semibold">After</th>
            </tr>
          </thead>
          <tbody>
            {diff.params.map((p) => (
              <tr key={p.path} className="border-t border-border">
                <td className="py-1.5 pr-2 font-medium">{p.label}</td>
                <td className="py-1.5 pr-2 text-danger tabular-nums line-through decoration-danger/40">{p.from}</td>
                <td className="py-1.5 font-semibold text-success tabular-nums">{p.to}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {diff.added.length > 0 && <p><span className="font-semibold text-success">Added:</span> {diff.added.map((e) => e.name).join(', ')}</p>}
      {diff.removed.length > 0 && <p><span className="font-semibold text-danger">Removed:</span> {diff.removed.map((e) => e.name).join(', ')}</p>}
      {diff.changed.length > 0 && <p><span className="font-semibold">Changed:</span> {diff.changed.map((e) => `${e.name} (${e.fields.slice(0, 3).join(', ')}${e.fields.length > 3 ? '…' : ''})`).join('; ')}</p>}
      {diff.overrides > 0 && <p>{diff.overrides} member override{diff.overrides === 1 ? '' : 's'} changed</p>}
      {diff.annotations[0] !== diff.annotations[1] && <p>Annotations: {diff.annotations[0]} → {diff.annotations[1]}</p>}
      {diff.sheets[0] !== diff.sheets[1] && <p>Sheets: {diff.sheets[0]} → {diff.sheets[1]}</p>}
    </div>
  )
}

export function HistorySheet({ open, onOpenChange, project }: { open: boolean; onOpenChange: (o: boolean) => void; project: DrawingProject }) {
  const allVersions = useStudio((s) => s.versions)
  const allRevisions = useStudio((s) => s.revisions)
  const versions = React.useMemo(() => allVersions.filter((v) => v.projectId === project.id).sort((a, b) => b.n - a.n), [allVersions, project.id])
  const revisions = React.useMemo(() => allRevisions.filter((r) => r.projectId === project.id).sort((a, b) => b.index - a.index), [allRevisions, project.id])
  const members = useTeamLookup()
  const readOnly = useEditor((s) => s.readOnly)
  const [compare, setCompare] = React.useState<{ label: string; diff: ModelDiff } | null>(null)
  const load = async (key: string) => {
    const s = await modelDb.get(key)
    if (!s) throw new Error('This version is not in this browser storage')
    const r = parseModel(s.model)
    if (!r.ok) throw new Error(r.error)
    return r.model
  }
  const restore = async (key: string, label: string) => {
    try {
      const m = await load(key)
      useEditor.getState().replaceModel(m)
      toast.success(`${label} restored into the working copy`, { description: 'Undo (Ctrl+Z) brings back the previous state.' })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Restore failed')
    }
  }
  const diffWith = async (key: string, label: string) => {
    try {
      const m = await load(key)
      setCompare({ label, diff: diffModels(m, useEditor.getState().model!) })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Compare failed')
    }
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[min(100vw,28rem)]" aria-describedby={undefined}>
        <div className="border-b border-border px-5 py-4 pr-12">
          <h2 className="font-display text-lg font-semibold">Version history</h2>
          <p className="text-[13px] text-muted-foreground">Autosave keeps the working copy. Save (Ctrl+S) adds a version you can return to. Revisions are frozen snapshots for review.</p>
        </div>
        <div className="thin-scrollbar grid flex-1 content-start gap-5 overflow-y-auto p-5">
          {compare && (
            <div className="grid gap-2 rounded-lg border border-primary/40 bg-primary-soft/20 p-3">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold">{compare.label} → working copy</p>
                <Button size="xs" variant="ghost" onClick={() => setCompare(null)}>
                  Close
                </Button>
              </div>
              <DiffList diff={compare.diff} />
            </div>
          )}
          <section className="grid gap-2">
            <h3 className="text-[11.5px] font-semibold tracking-wide text-muted-foreground uppercase">Revisions</h3>
            {revisions.length ? (
              revisions.map((r) => (
                <div key={r.id} className="flex items-center gap-3 rounded-md border border-border p-2.5">
                  <span className="grid size-8 place-items-center rounded bg-muted font-display text-[13px] font-bold">{r.label}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">{r.description || 'Revision'}</p>
                    <p className="text-[11.5px] text-muted-foreground">{r.status.replace('_', ' ')} · {relativeTime(r.createdAt)}</p>
                  </div>
                  <Button size="xs" variant="ghost" onClick={() => diffWith(r.snapshotKey, `Rev ${r.label}`)}>
                    <GitCompareArrows /> Compare
                  </Button>
                  <Button size="xs" variant="outline" disabled={!!readOnly} onClick={() => restore(r.snapshotKey, `Revision ${r.label}`)}>
                    <RotateCcw /> Restore
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-muted-foreground">No revisions submitted yet.</p>
            )}
          </section>
          <section className="grid gap-2">
            <h3 className="text-[11.5px] font-semibold tracking-wide text-muted-foreground uppercase">Saved versions</h3>
            {versions.length ? (
              versions.map((v) => (
                <div key={v.id} className="flex items-center gap-3 rounded-md border border-border p-2.5">
                  <span className="grid size-8 place-items-center rounded bg-muted text-[12px] font-bold tabular-nums">v{v.n}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">{v.label || formatDate(v.savedAt, 'datetime')}</p>
                    <p className="text-[11.5px] text-muted-foreground">{members.get(v.savedBy)?.name ?? 'Unknown'} · {relativeTime(v.savedAt)}</p>
                  </div>
                  <Button size="xs" variant="ghost" onClick={() => diffWith(v.key, `Version ${v.n}`)}>
                    <GitCompareArrows /> Compare
                  </Button>
                  <Button size="xs" variant="outline" disabled={!!readOnly} onClick={() => restore(v.key, `Version ${v.n}`)}>
                    <RotateCcw /> Restore
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-muted-foreground">No saved versions yet. Press Save (Ctrl+S) to create one.</p>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  )
}

/* ----------------------------------------------------------- Validation */
const CAT_LABEL: Record<Issue['category'], string> = { geometry: 'Geometry and model checks', configuration: 'Configuration', rules: 'Company rules (configurable)', references: 'References' }

export function ValidationSheet({ open, onOpenChange, project }: { open: boolean; onOpenChange: (o: boolean) => void; project: DrawingProject }) {
  const issues = useValidation()
  const select = useEditor((s) => s.select)
  const readOnly = useEditor((s) => s.readOnly)
  const access = useStudioAccess()
  const user = useCurrentUser()
  const allRevisions = useStudio((s) => s.revisions)
  const revisions = React.useMemo(() => allRevisions.filter((r) => r.projectId === project.id), [allRevisions, project.id])
  const members = useTeamLookup()
  const [submitOpen, setSubmitOpen] = React.useState(false)
  const errors = issues.filter((i) => i.severity === 'error').length
  const warnings = issues.filter((i) => i.severity === 'warning').length
  const approved = [...revisions].filter((r) => r.status === 'approved').sort((a, b) => b.index - a.index)[0]
  const pending = revisions.find((r) => r.status === 'submitted')
  const cleanup = () => {
    const ids = new Set(issues.filter((i) => i.id === 'orphan-overrides').flatMap((i) => i.targets))
    const dangling = new Set(issues.filter((i) => i.id.startsWith('ref:')).flatMap((i) => i.targets))
    useEditor.getState().commit((m) => ({ ...m, overrides: Object.fromEntries(Object.entries(m.overrides).filter(([k]) => !ids.has(k))), annotations: m.annotations.filter((a) => !dangling.has(a.id)) }))
    toast.success(`Removed ${ids.size} orphaned override${ids.size === 1 ? '' : 's'} and ${dangling.size} broken dimension${dangling.size === 1 ? '' : 's'}`)
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[min(100vw,30rem)]" aria-describedby={undefined}>
        <div className="border-b border-border px-5 py-4 pr-12">
          <h2 className="font-display text-lg font-semibold">Validate design</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={errors ? 'danger' : 'success'} size="sm">{errors} error{errors === 1 ? '' : 's'}</Badge>
            <Badge tone={warnings ? 'warning' : 'neutral'} size="sm">{warnings} warning{warnings === 1 ? '' : 's'}</Badge>
          </div>
        </div>
        <div className="thin-scrollbar grid flex-1 content-start gap-5 overflow-y-auto p-5">
          {(['geometry', 'configuration', 'rules', 'references'] as const).map((cat) => {
            const list = issues.filter((i) => i.category === cat)
            return (
              <section key={cat} className="grid gap-2">
                <h3 className="flex items-center justify-between text-[11.5px] font-semibold tracking-wide text-muted-foreground uppercase">
                  {CAT_LABEL[cat]}
                  {cat === 'references' && list.some((i) => i.id === 'orphan-overrides' || i.id.startsWith('ref:')) && !readOnly && (
                    <Button size="xs" variant="outline" onClick={cleanup}>
                      Clean up references
                    </Button>
                  )}
                </h3>
                {list.length ? (
                  <ul className="grid gap-1.5">
                    {list.map((i) => (
                      <li key={i.id}>
                        <button type="button" onClick={() => i.targets.length && select(i.targets.slice(0, 50))} className={cn('flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left text-[12.5px] leading-snug', i.severity === 'error' ? 'bg-danger-soft text-danger' : i.severity === 'warning' ? 'bg-warning-soft text-warning' : 'bg-info-soft text-info', i.targets.length && 'hover:brightness-95')}>
                          {i.severity === 'error' ? <CircleAlert className="mt-px size-4 shrink-0" /> : i.severity === 'warning' ? <TriangleAlert className="mt-px size-4 shrink-0" /> : <Info className="mt-px size-4 shrink-0" />}
                          <span>
                            {i.message}
                            {i.hint && <span className="mt-0.5 block text-[11.5px] opacity-80">{i.hint}</span>}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="flex items-center gap-1.5 text-[12.5px] text-success">
                    <CircleCheck className="size-4" /> No issues
                  </p>
                )}
              </section>
            )
          })}
          <section className="grid gap-2 rounded-lg border border-border p-3">
            <h3 className="flex items-center gap-1.5 text-[11.5px] font-semibold tracking-wide text-muted-foreground uppercase">
              <ShieldCheck className="size-4" /> Professional review
            </h3>
            <p className="text-[12.5px]">{pending ? `Revision ${pending.label} is waiting for review.` : approved ? `Revision ${approved.label} approved by ${members.get(approved.reviewerId ?? '')?.name ?? 'a reviewer'} on ${formatDate(approved.reviewedAt)}.` : 'Not reviewed. The design is conceptual and not for construction.'}</p>
            <p className="text-[11.5px] leading-snug text-muted-foreground">These checks cover geometry and configuration only. They do not check loads, member capacity, connections or foundations, and internal approval is not a structural certification.</p>
            {access.can('review.submit') && !pending && (
              <Button size="sm" disabled={!!readOnly || errors > 0} onClick={() => setSubmitOpen(true)}>
                <Send /> Submit for review
              </Button>
            )}
            {errors > 0 && <p className="text-[11.5px] text-danger">Fix the errors before submitting.</p>}
          </section>
        </div>
        <SubmitRevisionDialog open={submitOpen} onOpenChange={setSubmitOpen} project={project} errors={errors} actorId={user.id} />
      </SheetContent>
    </Sheet>
  )
}

export function SubmitRevisionDialog({ open, onOpenChange, project, errors, actorId }: { open: boolean; onOpenChange: (o: boolean) => void; project: DrawingProject; errors: number; actorId: string }) {
  const [description, setDescription] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const submit = async () => {
    const model = useEditor.getState().model
    if (!model) return
    setBusy(true)
    try {
      const r = await submitRevision({ project, model, description, notes, actorId, errors })
      toast.success(`Revision ${r.label} submitted for review`, { description: 'The snapshot is frozen; the editor is locked until the reviewer decides.' })
      onOpenChange(false)
      setDescription('')
      setNotes('')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Submission failed')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Submit for review</DialogTitle>
          <DialogDescription>The current design is frozen as the next revision. Later edits do not change it.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <Field label="What changed" required>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="First issue / Increased span to 18 m" maxLength={140} />
          </Field>
          <Field label="Notes for the reviewer" optional>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy} disabled={busy || !description.trim()}>
            Submit revision
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* --------------------------------------------------------------- Import */
export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const model = useEditor((s) => s.model)
  const view = useEditor((s) => s.view)
  const [file, setFile] = React.useState<{ name: string; text: string } | null>(null)
  const [units, setUnits] = React.useState('auto')
  const fileRef = React.useRef<HTMLInputElement>(null)
  const target = view === '3d' ? 'floor' : view
  const ext = file?.name.toLowerCase().split('.').pop()
  const unsupported = ext && !['json', 'dxf'].includes(ext)
  const dxf = React.useMemo(() => {
    if (ext !== 'dxf' || !file) return null
    try {
      return { ok: true as const, data: parseDxf(file.text) }
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : 'Unreadable DXF' }
    }
  }, [file, ext])
  const json = React.useMemo(() => (ext === 'json' && file ? parseModel(file.text) : null), [file, ext])
  const close = () => {
    onOpenChange(false)
    setFile(null)
  }
  const importJson = () => {
    if (!json?.ok) return
    useEditor.getState().replaceModel(json.model)
    useEditor.getState().requestFit()
    toast.success('Design imported', { description: 'The previous design can be restored with Undo.' })
    close()
  }
  const importDxf = () => {
    if (!dxf?.ok || !model) return
    const d = dxf.data
    const k = units === 'auto' ? d.unitsToMm : Number(units)
    const pk = projectionOf(target, model)
    const depth = workPlane(target, model)
    const W = (p: V2) => unproj(pk, [p[0] * k, p[1] * k], depth)
    const b = BASIS[pk]
    const rot = (() => {
      const m = [b.r[0], b.up[0], b.n[0], b.r[1], b.up[1], b.n[1], b.r[2], b.up[2], b.n[2]] as const
      const y = Math.asin(Math.max(-1, Math.min(1, m[2])))
      const x = Math.abs(m[2]) < 0.9999999 ? Math.atan2(-m[5], m[8]) : Math.atan2(m[7], m[4])
      const z = Math.abs(m[2]) < 0.9999999 ? Math.atan2(-m[1], m[0]) : 0
      return [x, y, z].map((v) => Math.round(((v * 180) / Math.PI) * 1e6) / 1e6) as [number, number, number]
    })()
    const layer = uid('ly')
    const els: Element[] = []
    const thickness = isPlanView(pk) ? 100 : 50
    d.lines.forEach(([a, c], i) => els.push({ ...makeMember(uid('el'), W(a), W(c), { shape: 'RHS', d: 50, b: 50, t: 3 }), name: `DXF line ${i + 1}`, layerId: layer }))
    d.polylines.forEach((p, i) => {
      if (p.closed && p.pts.length >= 3) {
        const cx = p.pts.reduce((s, q) => s + q[0], 0) / p.pts.length
        const cy = p.pts.reduce((s, q) => s + q[1], 0) / p.pts.length
        els.push({ ...makePrism(uid('el'), W([cx, cy]), p.pts.map((q) => [(q[0] - cx) * k, (q[1] - cy) * k] as [number, number]), thickness, rot), name: `DXF outline ${i + 1}`, layerId: layer })
      } else for (let j = 0; j < p.pts.length - 1; j++) els.push({ ...makeMember(uid('el'), W(p.pts[j]!), W(p.pts[j + 1]!), { shape: 'RHS', d: 50, b: 50, t: 3 }), name: `DXF polyline ${i + 1}.${j + 1}`, layerId: layer })
    })
    d.circles.forEach((c, i) => els.push({ ...makeCylinder(uid('el'), W(c.c), c.r * k, thickness, rot), name: `DXF circle ${i + 1}`, layerId: layer }))
    d.arcs.forEach((a, i) => els.push({ ...makeArc(uid('el'), W(a.c), rot, a.r * k, a.start, a.end <= a.start ? a.end + 360 : a.end, { shape: 'RHS', d: 50, b: 50, t: 3 }), name: `DXF arc ${i + 1}`, layerId: layer }))
    const notes = d.texts.map((t) => ({ id: uid('an'), type: 'text' as const, view: target, layerId: 'ly-annotations', visible: true, locked: false, at: [t.at[0] * k, t.at[1] * k] as V2, text: t.text, size: Math.max(1.5, (t.h * k) / model.setup.scale), rotation: 0 }))
    useEditor.getState().commit((m) => ({ ...m, layers: [...m.layers, { id: layer, name: `DXF ${file!.name}`.slice(0, 40), colour: '#7c3aed', visible: true, locked: false }], elements: [...m.elements, ...els], annotations: [...m.annotations, ...notes] }))
    useEditor.getState().requestFit()
    toast.success(`Imported ${els.length} elements and ${notes.length} texts`, { description: `Placed on the ${target} work plane on a new layer.` })
    close()
  }
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(o) : close())}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Import</DialogTitle>
          <DialogDescription>Studio design files (.qfdesign.json) replace the current design. DXF drawings (ASCII) add geometry to a 2D view. STEP, IFC and binary DXF are not supported in this build.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <input ref={fileRef} type="file" accept=".json,.dxf,.step,.stp,.ifc" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setFile({ name: f.name, text: await f.text() }); e.target.value = '' }} />
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            <FileUp /> {file ? file.name : 'Choose a file'}
          </Button>
          {unsupported && <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{ext?.toUpperCase()} import is not supported. It needs a CAD kernel (OpenCascade), which this build does not include. Export a DXF from your CAD software instead.</p>}
          {json && !json.ok && <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{json.error}</p>}
          {json?.ok && (
            <p className="text-[13px]">
              {json.model.structure ? `Parametric structure ${Math.round(json.model.structure.length / 100) / 10} × ${Math.round(json.model.structure.width / 100) / 10} m` : 'No parametric structure'}, {json.model.elements.length} elements, {json.model.annotations.length} annotations{json.migrated ? ' (will be upgraded to the current format)' : ''}.
            </p>
          )}
          {dxf && !dxf.ok && <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{dxf.error}</p>}
          {dxf?.ok && (
            <div className="grid gap-3 text-[13px]">
              <p>
                {dxf.data.lines.length} lines, {dxf.data.polylines.length} polylines, {dxf.data.circles.length} circles, {dxf.data.arcs.length} arcs, {dxf.data.texts.length} texts.
                {Object.keys(dxf.data.skipped).length > 0 && <span className="block text-muted-foreground">Skipped: {Object.entries(dxf.data.skipped).map(([t, n]) => `${n} ${t}`).join(', ')}</span>}
              </p>
              <Field label="Units in the file">
                <NativeSelect value={units} onChange={(e) => setUnits(e.target.value)}>
                  <option value="auto">From the file header ({dxf.data.unitsToMm === 1 ? 'mm' : `${dxf.data.unitsToMm} mm per unit`})</option>
                  <option value="1">Millimetres</option>
                  <option value="10">Centimetres</option>
                  <option value="1000">Metres</option>
                  <option value="25.4">Inches</option>
                  <option value="304.8">Feet</option>
                </NativeSelect>
              </Field>
              <p className="text-muted-foreground">Geometry goes onto the {target} work plane, on its own layer. Lines become members, closed outlines become solids and circles become cylinders.</p>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button onClick={ext === 'dxf' ? importDxf : importJson} disabled={!(json?.ok || dxf?.ok) || !!useEditor.getState().readOnly}>
            {ext === 'json' ? 'Replace design' : 'Import geometry'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
