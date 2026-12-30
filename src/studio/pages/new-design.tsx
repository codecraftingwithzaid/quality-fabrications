import * as React from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ArrowRight, FileUp, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/controls'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Card, CardContent, CardHeader } from '@/components/ui/surface'
import { PageHeader } from '@/admin/components/bits'
import { useCurrentUser } from '@/admin/lib/session'
import { useAdminTitle } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { NumberInput } from '../components/fields'
import { Dimension, ModelPreview, StudioGate, TEMPLATE_CATEGORY_META, metres } from '../components/ui'
import { useStudioAccess } from '../hooks'
import { generate, structureProblem } from '../model/generate'
import { parseModel } from '../model/serialize'
import type { DesignModel, RoofType, StructureParams } from '../model/types'
import { createProjectWithModel, modelFromTemplate, structureFromTemplate } from '../project-factory'
import { useStudio } from '../store/studio-store'
import { TEMPLATE_CATEGORIES, type TemplateCategory } from '../types'

const ROOF_LABEL: Record<RoofType, string> = { gable: 'Gable', mono: 'Mono-slope', curved: 'Curved', flat: 'Flat' }

export default function NewDesignPage() {
  useAdminTitle('New design')
  return (
    <StudioGate cap="project.create">
      <NewDesign />
    </StudioGate>
  )
}

function NewDesign() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const user = useCurrentUser()
  const access = useStudioAccess()
  const templates = useStudio((s) => s.templates)
  const settings = useStudio((s) => s.settings)
  const clients = useBusiness((s) => s.clients)
  const bizProjects = useBusiness((s) => s.projects)
  const team = useBusiness((s) => s.team)
  const published = templates.filter((t) => t.status === 'published')
  const [category, setCategory] = React.useState<TemplateCategory | 'all'>('all')
  const [templateId, setTemplateId] = React.useState(() => params.get('template') ?? published[0]?.id ?? '')
  const template = templates.find((t) => t.id === templateId)
  const [configId, setConfigId] = React.useState<string>('')
  const [structure, setStructure] = React.useState<StructureParams | null>(() => (template ? structureFromTemplate(template) : null))
  const [imported, setImported] = React.useState<{ model: DesignModel; name: string } | null>(null)
  const [title, setTitle] = React.useState('')
  const [clientId, setClientId] = React.useState(params.get('client') ?? '')
  const [businessProjectId, setBusinessProjectId] = React.useState('none')
  const [designerId, setDesignerId] = React.useState(access.can('model.edit') ? user.id : 'u-vikram')
  const [reviewerId, setReviewerId] = React.useState('u-sameer')
  const [dueDate, setDueDate] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [touched, setTouched] = React.useState(false)
  const fileRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!template) return
    setStructure(structureFromTemplate(template, configId || undefined))
  }, [templateId, configId]) // eslint-disable-line react-hooks/exhaustive-deps

  const s = imported ? imported.model.structure : structure
  const elements = imported ? imported.model.elements : template?.elements
  const gen = React.useMemo(() => (s ? generate({ ...modelFromTemplate(undefined, s, settings), elements: elements ?? [] }) : null), [s, elements, settings])
  const problem = s ? structureProblem(s) : null
  const r = template?.ranges
  const out = (v: number, [lo, hi]: [number, number]) => v < lo || v > hi
  const rangeWarnings = !imported && s && r ? [out(s.length, r.length) && 'length', out(s.width, r.width) && 'width', out(s.eaveHeight, r.eaveHeight) && 'eave height', out(s.bays, r.bays) && 'bay count'].filter(Boolean) : []
  const patch = (fn: (p: StructureParams) => StructureParams) => setStructure((p) => (p ? fn(structuredClone(p)) : p))
  const activeTeam = team.filter((m) => m.status === 'active')
  const clientProjects = bizProjects.filter((p) => p.clientId === clientId)
  const defaultTitle = imported ? imported.name : template && s ? `${template.name.split(' — ')[0]} ${metres(s.length)} × ${metres(s.width)}` : ''
  const canCreate = !!clientId && (title.trim() || defaultTitle) && !problem && (imported || template)

  const onImport = async (file: File) => {
    const res = parseModel(await file.text())
    if (!res.ok) {
      toast.error('Could not import the design', { description: res.error })
      return
    }
    setImported({ model: res.model, name: file.name.replace(/\.(qfdesign\.)?json$/i, '') })
    toast.success('Design file loaded', { description: res.migrated ? 'The file was upgraded to the current format.' : 'Review the details and create the project.' })
  }

  const create = async () => {
    setTouched(true)
    if (!canCreate) return
    setBusy(true)
    try {
      const model = imported ? imported.model : modelFromTemplate(template, s, settings)
      const project = await createProjectWithModel(
        {
          title: title.trim() || defaultTitle,
          clientId,
          category: template?.category ?? 'custom',
          templateId: imported ? undefined : template?.id,
          templateVersion: imported ? undefined : template?.version,
          designerId,
          reviewerId,
          businessProjectId: businessProjectId === 'none' ? undefined : businessProjectId,
          dueDate: dueDate || undefined,
          description,
        },
        model,
        user.id,
      )
      toast.success(`${project.number} created`, { description: 'Opening the editor.' })
      navigate(`/admin/studio/editor/${project.id}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'The project could not be created')
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="New design" description="Start from a template, size the structure, then open it in the editor. Everything stays editable afterwards." back={{ to: '/admin/studio/projects', label: 'Drawing projects' }} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="grid min-w-0 gap-5">
          <Card>
            <CardHeader
              eyebrow="Step 1"
              title="Starting point"
              action={
                <>
                  <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
                  <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                    <FileUp /> Import design file
                  </Button>
                </>
              }
            />
            <CardContent className="grid gap-4">
              {imported ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary-soft/30 p-4">
                  <div>
                    <p className="text-sm font-semibold">Imported: {imported.name}</p>
                    <p className="text-xs text-muted-foreground">{imported.model.structure ? `${metres(imported.model.structure.length)} × ${metres(imported.model.structure.width)}` : 'Free geometry'} · {imported.model.elements.length} elements</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setImported(null)}>
                    Use a template instead
                  </Button>
                </div>
              ) : (
                <>
                  <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter templates by category">
                    {(['all', ...TEMPLATE_CATEGORIES] as const).map((c) => (
                      <button key={c} type="button" onClick={() => setCategory(c)} aria-pressed={category === c} className={cn('h-8 shrink-0 rounded-md border px-3 text-[12.5px] font-semibold transition-colors', category === c ? 'border-primary bg-primary-soft text-primary-soft-foreground' : 'border-border text-muted-foreground hover:bg-hover hover:text-foreground')}>
                        {c === 'all' ? 'All' : TEMPLATE_CATEGORY_META[c].label}
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3" role="radiogroup" aria-label="Template">
                    {published
                      .filter((t) => category === 'all' || t.category === category)
                      .map((t) => {
                        const Icon = TEMPLATE_CATEGORY_META[t.category].icon
                        const on = t.id === templateId
                        return (
                          <button key={t.id} type="button" role="radio" aria-checked={on} onClick={() => { setTemplateId(t.id); setConfigId('') }} className={cn('group grid overflow-hidden rounded-lg border text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30', on ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-border-strong')}>
                            <div className="drafting-grid h-32 border-b border-border bg-muted/40 p-2 text-foreground/80">
                              <ModelPreview structure={t.params} elements={t.elements} detail="low" label={`${t.name} preview`} />
                            </div>
                            <div className="grid gap-1 p-3">
                              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase">
                                <Icon className="size-3.5" aria-hidden /> {TEMPLATE_CATEGORY_META[t.category].label}
                              </span>
                              <span className="text-[13.5px] leading-snug font-semibold">{t.name}</span>
                              <span className="text-xs text-muted-foreground tabular-nums">
                                {metres(t.params.length)} × {metres(t.params.width)} × {metres(t.params.eaveHeight)} · v{t.version}
                              </span>
                            </div>
                          </button>
                        )
                      })}
                  </div>
                  {!published.length && <p className="text-[13px] text-muted-foreground">No published templates. Publish one in the Template Library.</p>}
                </>
              )}
            </CardContent>
          </Card>

          {!imported && template && s && (
            <Card>
              <CardHeader eyebrow="Step 2" title="Size and configuration" description="Dimensions drive the whole model. You can change them later in the editor." />
              <CardContent className="grid gap-4 sm:grid-cols-2">
                {template.configurations.length > 0 && (
                  <Field label="Configuration" className="sm:col-span-2">
                    <Segmented ariaLabel="Configuration" value={configId || 'default'} onValueChange={(v) => setConfigId(v === 'default' ? '' : v)} options={[{ value: 'default', label: 'Template default' }, ...template.configurations.map((c) => ({ value: c.id, label: c.name, title: c.description }))]} className="flex-wrap" />
                  </Field>
                )}
                <Field label="Length" hint={`Template range ${metres(template.ranges.length[0])} – ${metres(template.ranges.length[1])}`}>
                  <NumberInput unit="m" value={s.length} min={1000} max={300000} onCommit={(v) => patch((p) => ({ ...p, length: v }))} />
                </Field>
                <Field label="Width (span)" hint={`Template range ${metres(template.ranges.width[0])} – ${metres(template.ranges.width[1])}`}>
                  <NumberInput unit="m" value={s.width} min={1000} max={120000} onCommit={(v) => patch((p) => ({ ...p, width: v }))} />
                </Field>
                <Field label="Eave height" hint={`Template range ${metres(template.ranges.eaveHeight[0])} – ${metres(template.ranges.eaveHeight[1])}`}>
                  <NumberInput unit="m" value={s.eaveHeight} min={1000} max={40000} onCommit={(v) => patch((p) => ({ ...p, eaveHeight: v }))} />
                </Field>
                <Field label="Bays" hint={`Bay spacing ${metres(s.length / Math.max(1, s.bays))}`}>
                  <NumberInput unit="" integer value={s.bays} min={1} max={200} step={1} onCommit={(v) => patch((p) => ({ ...p, bays: v }))} />
                </Field>
                <Field label="Roof type" className="sm:col-span-2">
                  <Segmented ariaLabel="Roof type" value={s.roof.type} onValueChange={(v) => patch((p) => ({ ...p, roof: { ...p.roof, type: v } }))} options={template.roofOptions.map((r) => ({ value: r, label: ROOF_LABEL[r] }))} />
                </Field>
                {s.roof.type === 'curved' ? (
                  <Field label="Roof rise">
                    <NumberInput unit="m" value={s.roof.rise} min={100} max={s.width / 2} onCommit={(v) => patch((p) => ({ ...p, roof: { ...p.roof, rise: v } }))} />
                  </Field>
                ) : s.roof.type !== 'flat' ? (
                  <Field label="Roof pitch">
                    <NumberInput unit="°" value={s.roof.pitch} min={0.5} max={45} step={0.5} onCommit={(v) => patch((p) => ({ ...p, roof: { ...p.roof, pitch: v } }))} />
                  </Field>
                ) : null}
                {rangeWarnings.length > 0 && (
                  <p className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-[13px] text-warning sm:col-span-2" role="status">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    The {rangeWarnings.join(', ')} {rangeWarnings.length === 1 ? 'is' : 'are'} outside the range this template was prepared for. You can continue; the design will be flagged for review.
                  </p>
                )}
                {problem && (
                  <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger sm:col-span-2" role="alert">
                    {problem}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader eyebrow={imported ? 'Step 2' : 'Step 3'} title="Project details" />
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Drawing title" className="sm:col-span-2" hint={!title ? `Leave empty to use "${defaultTitle}"` : undefined}>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={defaultTitle} maxLength={120} />
              </Field>
              <Field label="Customer" required error={touched && !clientId ? 'Choose the customer' : undefined} hint={<>Customers come from Clients. <Link to="/admin/clients?new=1" className="font-semibold text-primary hover:underline">Add a client</Link></>}>
                <Select value={clientId} onValueChange={(v) => { setClientId(v); setBusinessProjectId('none') }}>
                  <SelectTrigger aria-label="Customer">
                    <SelectValue placeholder="Choose a customer" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.filter((c) => c.status === 'active').map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.company}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Related business project" optional>
                <Select value={businessProjectId} onValueChange={setBusinessProjectId} disabled={!clientId}>
                  <SelectTrigger aria-label="Related business project">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {clientProjects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Designer">
                <Select value={designerId} onValueChange={setDesignerId}>
                  <SelectTrigger aria-label="Designer">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activeTeam.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Reviewer">
                <Select value={reviewerId} onValueChange={setReviewerId}>
                  <SelectTrigger aria-label="Reviewer">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activeTeam.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Due date" optional>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </Field>
              <Field label="Description" optional className="sm:col-span-2">
                <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Purpose, site, special requirements…" />
              </Field>
            </CardContent>
          </Card>
        </div>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <Card className="overflow-hidden">
            <div className="drafting-grid h-64 border-b border-border bg-muted/30 p-3 text-foreground/80">{s ? <ModelPreview structure={s} elements={elements} label="Design preview" /> : <p className="grid h-full place-items-center text-[13px] text-muted-foreground">Free geometry — no parametric structure</p>}</div>
            <CardContent className="grid gap-4 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="warning" size="sm">Conceptual · not for construction</Badge>
                {imported && <Badge size="sm">Imported</Badge>}
              </div>
              {s && gen?.key ? (
                <dl className="grid grid-cols-2 gap-3">
                  <Dimension label="Footprint" value={`${metres(s.length)} × ${metres(s.width)}`} />
                  <Dimension label="Ridge height" value={metres(gen.key.ridge)} />
                  <Dimension label="Bay spacing" value={metres(gen.key.bay)} />
                  <Dimension label="Frames" value={gen.key.frames} />
                  <Dimension label="Roof" value={s.roof.type === 'curved' ? `Curved, ${metres(s.roof.rise)} rise` : `${ROOF_LABEL[s.roof.type]} ${s.roof.type === 'flat' ? '' : `${s.roof.pitch}°`}`} />
                  <Dimension label="Generated parts" value={gen.parts.length.toLocaleString('en-IN')} />
                </dl>
              ) : null}
              <Button size="lg" onClick={create} loading={busy} disabled={busy}>
                {busy ? 'Creating…' : (
                  <>
                    Create and open editor <ArrowRight />
                  </>
                )}
              </Button>
              {touched && !canCreate && <p className="text-xs text-danger">Choose a customer{problem ? ' and fix the dimensions' : ''} to continue.</p>}
              <p className="text-xs leading-relaxed text-muted-foreground">
                The project is numbered automatically ({settings.numberPrefix}/…). Published templates from the Template Library appear in step 1.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  )
}
