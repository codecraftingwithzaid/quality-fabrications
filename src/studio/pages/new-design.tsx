import * as React from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ArrowRight, FileUp, RotateCcw, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/controls'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Card, CardContent, CardHeader } from '@/components/ui/surface'
import { PageHeader } from '@/admin/components/bits'
import { SearchField } from '@/admin/components/filters'
import { useCurrentUser } from '@/admin/lib/session'
import { useAdminTitle } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { FavouriteButton, ParameterForm, SCALE_SHORT, StartingPointNotice, SupportBadge, TemplateThumb } from '../components/library-ui'
import { Dimension, ModelPreview, StudioGate, TEMPLATE_CATEGORY_META, metres } from '../components/ui'
import { useStudioAccess } from '../hooks'
import { canCreateFrom, isFeatured, recentTemplateIds, useFavourites, useTemplateLibrary } from '../library'
import { STRUCTURE_TYPE_LABELS } from '../model/families/types'
import { generate, structureProblem } from '../model/generate'
import { parseModel } from '../model/serialize'
import type { DesignModel, ParamValue, RoofType } from '../model/types'
import { createProjectWithModel, modelFromTemplate } from '../project-factory'
import { useStudio } from '../store/studio-store'
import { allLimitations, outOfRange, parameterProblems, parameterValues } from '../templates'
import { TEMPLATE_CATEGORIES, type DrawingTemplate, type TemplateCategory } from '../types'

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
  const { all, byId } = useTemplateLibrary()
  const settings = useStudio((s) => s.settings)
  const clients = useBusiness((s) => s.clients)
  const bizProjects = useBusiness((s) => s.projects)
  const team = useBusiness((s) => s.team)
  const creatable = React.useMemo(() => all.filter(canCreateFrom), [all])
  const requested = params.get('template')
  const [templateId, setTemplateId] = React.useState(() => requested ?? creatable.find((t) => isFeatured(t, settings))?.id ?? creatable[0]?.id ?? '')
  const [picking, setPicking] = React.useState(!requested || !canCreateFromId(byId, requested))
  const template = byId.get(templateId)
  const usable = !!template && canCreateFrom(template)
  const [configId, setConfigId] = React.useState(params.get('config') ?? '')
  const [edits, setEdits] = React.useState<Record<string, ParamValue>>({})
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

  const pick = (id: string) => {
    setTemplateId(id)
    setConfigId('')
    setEdits({})
  }
  const configurationId = template?.configurations.some((c) => c.id === configId) ? configId : undefined
  const baseModel = React.useMemo(() => (usable ? modelFromTemplate(template, settings, { configurationId }) : null), [template, usable, configurationId, settings])
  const defaults = React.useMemo(() => (template && baseModel ? parameterValues(template, baseModel) : {}), [template, baseModel])
  const values = React.useMemo(() => ({ ...defaults, ...edits }), [defaults, edits])
  const model = React.useMemo(() => (usable && Object.keys(edits).length ? modelFromTemplate(template, settings, { configurationId, values: edits }) : baseModel), [template, usable, configurationId, edits, settings, baseModel])
  const design = imported ? imported.model : model
  const gen = React.useMemo(() => (design ? generate(design) : null), [design])
  const s = design?.structure ?? null
  const problems = imported
    ? []
    : [...new Set([...(template ? parameterProblems(template, values) : []), ...(s ? [structureProblem(s)].filter((x): x is string => !!x) : []), ...(gen?.issues.filter((i) => i.severity === 'error' && i.category === 'geometry').map((i) => i.message) ?? [])])]
  const warnings = template && !imported ? outOfRange(template, values) : []
  const activeTeam = team.filter((m) => m.status === 'active')
  const clientProjects = bizProjects.filter((p) => p.clientId === clientId)
  const baseName = template?.name.split(' — ')[0] ?? ''
  const defaultTitle = imported ? imported.name : template ? (s ? `${baseName} ${metres(s.length)} × ${metres(s.width)}` : baseName) : ''
  const canCreate = !!clientId && !!(title.trim() || defaultTitle) && !problems.length && !!design
  const size = gen && gen.parts.length ? { l: gen.bounds.max[0] - gen.bounds.min[0], w: gen.bounds.max[1] - gen.bounds.min[1], h: gen.bounds.max[2] - Math.min(0, gen.bounds.min[2]) } : null
  const notCreatable = !imported && template && !usable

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
    if (!canCreate || !design) return
    setBusy(true)
    try {
      const project = await createProjectWithModel(
        {
          title: title.trim() || defaultTitle,
          clientId,
          category: imported ? 'advanced-custom' : (template?.category ?? 'advanced-custom'),
          templateId: imported ? undefined : template?.id,
          templateVersion: imported ? undefined : template?.version,
          designerId,
          reviewerId,
          businessProjectId: businessProjectId === 'none' ? undefined : businessProjectId,
          dueDate: dueDate || undefined,
          description,
        },
        design,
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
      <PageHeader title="New design" description="Start from a template, set its parameters, then open it in the editor. Everything stays editable afterwards." back={{ to: '/admin/studio/projects', label: 'Drawing projects' }} />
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
                    <p className="text-xs text-muted-foreground">{imported.model.structure ? `${metres(imported.model.structure.length)} × ${metres(imported.model.structure.width)}` : 'No parametric shed'} · {imported.model.elements.length} elements</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setImported(null)}>
                    Use a template instead
                  </Button>
                </div>
              ) : (
                <>
                  {notCreatable && (
                    <p className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-[13px] text-warning" role="status">
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                      “{template.name}” {template.support === 'catalogue' ? 'is catalogue only and has no generated design yet' : `is ${template.status === 'draft' ? 'a draft' : 'archived'}`}, so it cannot start a design. Choose another template.
                    </p>
                  )}
                  {template && usable && !picking ? (
                    <SelectedTemplate template={template} onChange={() => setPicking(true)} />
                  ) : (
                    <TemplatePicker templates={creatable} selectedId={templateId} onPick={pick} />
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {!imported && template && usable && (
            <Card>
              <CardHeader
                eyebrow="Step 2"
                title="Parameters"
                description={template.params ? 'Dimensions drive the whole model. You can change them later in the editor.' : 'These values drive the generated model. Everything else is editable later in the editor.'}
                action={
                  Object.keys(edits).length > 0 ? (
                    <Button variant="ghost" size="sm" onClick={() => setEdits({})}>
                      <RotateCcw /> Template values
                    </Button>
                  ) : undefined
                }
              />
              <CardContent className="grid gap-5">
                {template.configurations.length > 0 && (
                  <Field label="Configuration">
                    <Segmented ariaLabel="Configuration" value={configurationId ?? 'default'} onValueChange={(v) => { setConfigId(v === 'default' ? '' : v); setEdits({}) }} options={[{ value: 'default', label: 'Template default' }, ...template.configurations.map((c) => ({ value: c.id, label: c.name, title: c.description }))]} className="flex-wrap" />
                  </Field>
                )}
                <ParameterForm parameters={template.parameters} values={values} onChange={(k, v) => setEdits((e) => ({ ...e, [k]: v }))} />
                {warnings.length > 0 && (
                  <p className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-[13px] text-warning" role="status">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {warnings.map((w) => w.label.toLowerCase()).join(', ')} {warnings.length === 1 ? 'is' : 'are'} outside the range this template was prepared for. You can continue; the design will be flagged for review.
                  </p>
                )}
                {problems.length > 0 && (
                  <ul className="grid gap-1 rounded-md bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger" role="alert">
                    {problems.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader eyebrow={imported ? 'Step 2' : 'Step 3'} title="Project details" />
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Drawing title" className="sm:col-span-2" hint={!title && defaultTitle ? `Leave empty to use "${defaultTitle}"` : undefined}>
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
            <div className="drafting-grid h-64 border-b border-border bg-muted/30 p-3 text-foreground/80">
              {design ? <ModelPreview model={design} label="Design preview" /> : <p className="grid h-full place-items-center text-[13px] text-muted-foreground">Choose a template to see the design</p>}
            </div>
            <CardContent className="grid gap-4 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="warning" size="sm">Conceptual · not for construction</Badge>
                {imported && <Badge size="sm">Imported</Badge>}
                {!imported && template && template.support !== 'functional' && <SupportBadge template={template} />}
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
              ) : size ? (
                <dl className="grid grid-cols-2 gap-3">
                  <Dimension label="Length (X)" value={metres(size.l)} />
                  <Dimension label="Width (Y)" value={metres(size.w)} />
                  <Dimension label="Height" value={metres(size.h)} />
                  <Dimension label="Generated parts" value={gen!.parts.length.toLocaleString('en-IN')} />
                </dl>
              ) : null}
              <Button size="lg" onClick={create} loading={busy} disabled={busy}>
                {busy ? 'Creating…' : (
                  <>
                    Create and open editor <ArrowRight />
                  </>
                )}
              </Button>
              {touched && !canCreate && <p className="text-xs text-danger">{!design ? 'Choose a template that can create designs.' : problems.length ? 'Fix the parameter problems to continue.' : 'Choose a customer to continue.'}</p>}
              {!imported && template && usable && <Limitations template={template} />}
              <StartingPointNotice compact />
              <p className="text-xs leading-relaxed text-muted-foreground">The project is numbered automatically ({settings.numberPrefix}/…). The template itself is not changed; the design is an independent copy.</p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  )
}

const canCreateFromId = (byId: Map<string, DrawingTemplate>, id: string) => {
  const t = byId.get(id)
  return !!t && canCreateFrom(t)
}

function Limitations({ template }: { template: DrawingTemplate }) {
  const list = allLimitations(template)
  if (!list.length) return null
  return (
    <div className="grid gap-1 text-[12px] leading-snug text-muted-foreground">
      <p className="font-semibold text-foreground">Not modelled or checked</p>
      <ul className="list-disc pl-4">
        {list.slice(0, 3).map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      {list.length > 3 && (
        <Link to={`/admin/studio/templates/${template.id}`} className="font-semibold text-primary hover:underline">
          All {list.length} limitations
        </Link>
      )}
    </div>
  )
}

function SelectedTemplate({ template, onChange }: { template: DrawingTemplate; onChange: () => void }) {
  const Icon = TEMPLATE_CATEGORY_META[template.category].icon
  return (
    <div className="grid gap-3 rounded-lg border border-primary/50 p-3 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-center">
      <div className="drafting-grid h-28 rounded-md border border-border bg-muted/40 p-2 text-foreground/80">
        <TemplateThumb template={template} />
      </div>
      <div className="grid min-w-0 gap-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase">
          <Icon className="size-3.5" aria-hidden /> {TEMPLATE_CATEGORY_META[template.category].label}
        </span>
        <p className="text-[15px] leading-snug font-semibold">{template.name}</p>
        <p className="line-clamp-2 text-[12.5px] text-muted-foreground">{template.description}</p>
        <Link to={`/admin/studio/templates/${template.id}`} className="text-[12.5px] font-semibold text-primary hover:underline">
          Template details
        </Link>
      </div>
      <Button variant="outline" size="sm" onClick={onChange}>
        Change template
      </Button>
    </div>
  )
}

type PickerTab = 'featured' | 'favourites' | 'recent' | 'all'
const PICKER_PAGE = 9

/** Library picker for New Design: only templates that can create a design are offered. */
function TemplatePicker({ templates, selectedId, onPick }: { templates: DrawingTemplate[]; selectedId: string; onPick: (id: string) => void }) {
  const user = useCurrentUser()
  const settings = useStudio((s) => s.settings)
  const projects = useStudio((s) => s.projects)
  const favourites = useFavourites(user.id)
  const recent = React.useMemo(() => recentTemplateIds(projects, user.id, 9), [projects, user.id])
  const [tab, setTab] = React.useState<PickerTab>('featured')
  const [category, setCategory] = React.useState<TemplateCategory | 'all'>('all')
  const [q, setQ] = React.useState('')
  const [limit, setLimit] = React.useState(PICKER_PAGE)
  React.useEffect(() => setLimit(PICKER_PAGE), [tab, category, q])
  const inTab = (t: DrawingTemplate, k: PickerTab) => (k === 'featured' ? isFeatured(t, settings) : k === 'favourites' ? favourites.has(t.id) : k === 'recent' ? recent.includes(t.id) : true)
  const needle = q.trim().toLowerCase()
  const searching = !!needle || category !== 'all'
  const rows = templates
    .filter((t) => (searching ? true : inTab(t, tab)) && (category === 'all' || t.category === category) && (!needle || `${t.name} ${t.description} ${t.tags.join(' ')} ${TEMPLATE_CATEGORY_META[t.category].label}`.toLowerCase().includes(needle)))
    .sort((a, b) => (tab === 'recent' && !searching ? recent.indexOf(a.id) - recent.indexOf(b.id) : 0))
  const count = (k: PickerTab) => templates.filter((t) => inTab(t, k)).length
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented ariaLabel="Template collection" value={tab} onValueChange={setTab} size="sm" options={[{ value: 'featured', label: `Featured (${count('featured')})` }, { value: 'favourites', label: `Favourites (${count('favourites')})` }, { value: 'recent', label: `Recently used (${count('recent')})` }, { value: 'all', label: `All (${templates.length})` }]} className={cn('flex-wrap', searching && 'opacity-60')} />
        <NativeSelect value={category} onChange={(e) => setCategory(e.target.value as TemplateCategory | 'all')} aria-label="Category" className="h-8 w-auto text-[12.5px]">
          <option value="all">All categories</option>
          {TEMPLATE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {TEMPLATE_CATEGORY_META[c].label}
            </option>
          ))}
        </NativeSelect>
        <SearchField value={q} onChange={setQ} placeholder="Search templates…" className="sm:w-56" />
      </div>
      {searching && <p className="text-[12px] text-muted-foreground">Searching all templates{category !== 'all' ? ` in ${TEMPLATE_CATEGORY_META[category].label}` : ''}.</p>}
      {rows.length ? (
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3" role="radiogroup" aria-label="Template">
          {rows.slice(0, limit).map((t) => {
            const Icon = TEMPLATE_CATEGORY_META[t.category].icon
            const on = t.id === selectedId
            return (
              <div key={t.id} className={cn('relative grid overflow-hidden rounded-lg border transition-colors', on ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-border-strong')}>
                <button type="button" role="radio" aria-checked={on} onClick={() => onPick(t.id)} className="grid text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/30">
                  <div className="drafting-grid h-32 border-b border-border bg-muted/40 p-2 text-foreground/80">
                    <TemplateThumb template={t} label={`${t.name} preview`} />
                  </div>
                  <div className="grid gap-1 p-3 pr-10">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase">
                      <Icon className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{TEMPLATE_CATEGORY_META[t.category].label}</span>
                    </span>
                    <span className="text-[13.5px] leading-snug font-semibold">{t.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {SCALE_SHORT[t.scale]} · {STRUCTURE_TYPE_LABELS[t.structureType]}
                      {t.support === 'partial' ? ' · partial' : ''} · v{t.version}
                    </span>
                  </div>
                </button>
                <FavouriteButton template={t} size="icon-xs" className="absolute right-2 bottom-2" />
              </div>
            )
          })}
        </div>
      ) : (
        <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-[13px] text-muted-foreground">
          {!searching && tab === 'favourites' ? 'No favourites yet. Use the heart on a template to keep it here.' : !searching && tab === 'recent' ? 'Templates you create designs from appear here.' : 'No template matches. Try another search or category.'}
        </p>
      )}
      {rows.length > limit && (
        <Button variant="outline" size="sm" className="justify-self-center" onClick={() => setLimit((n) => n + PICKER_PAGE)}>
          Show {Math.min(PICKER_PAGE, rows.length - limit)} more
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        Built-in and published company templates are listed. Browse everything, including catalogue-only entries, in the <Link to="/admin/studio/templates" className="font-semibold text-primary hover:underline">Template library</Link>.
      </p>
    </div>
  )
}
