import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Archive, Copy, LayoutTemplate, Plus, Send, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox, Segmented, Switch } from '@/components/ui/controls'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Card, CardContent, CardHeader, EmptyState } from '@/components/ui/surface'
import { PageHeader } from '@/admin/components/bits'
import { useUnsavedGuard } from '@/admin/components/doc-actions'
import { useCurrentUser } from '@/admin/lib/session'
import { useAdminTitle } from '@/lib/seo'
import { uid } from '@/lib/utils'
import { systemTemplate } from '../catalogue'
import { FamilyFields } from '../components/family-fields'
import { NumberInput } from '../components/fields'
import { SCALE_LABELS, StartingPointNotice, templateModel } from '../components/library-ui'
import { ProfileField } from '../components/profile-field'
import { metres, ModelPreview, StudioGate, TEMPLATE_CATEGORY_META } from '../components/ui'
import { useRun, useStudioAccess } from '../hooks'
import { elementFromPreset, PRESET_LABELS, PRESET_USE } from '../model/components'
import { getFamily } from '../model/families'
import type { ParamField } from '../model/families/types'
import { generate, structureProblem } from '../model/generate'
import type { AssemblyElement, ParamValue, Profile, RoofType, StructureParams } from '../model/types'
import { useStudio } from '../store/studio-store'
import { fmtParam, normalizeTemplate, paramFromField, rangesAround, SHED_PARAMETER_KEYS, syncShedParameters } from '../templates'
import { TEMPLATE_CATEGORIES, TEMPLATE_SCALES, type DrawingTemplate, type TemplateCategory, type TemplateParameter, type TemplateRanges, type TemplateScale } from '../types'
import { TEMPLATE_STATUS } from './templates'

const ROOFS: { value: RoofType; label: string }[] = [{ value: 'gable', label: 'Gable' }, { value: 'mono', label: 'Mono-slope' }, { value: 'curved', label: 'Curved' }, { value: 'flat', label: 'Flat' }]
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean)

export default function TemplateEditorPage() {
  return (
    <StudioGate cap="template.edit">
      <Editor />
    </StudioGate>
  )
}

function Editor() {
  const { id = '' } = useParams()
  const stored = useStudio((s) => s.templates.find((t) => t.id === id))
  const builtIn = stored ? undefined : systemTemplate(id)
  useAdminTitle(stored?.name ?? builtIn?.name ?? 'Template')
  if (builtIn) return <BuiltInNotice t={builtIn} />
  if (!stored) return <EmptyState icon={<LayoutTemplate />} title="Template not found" description="Company templates are stored in this browser." action={<Button asChild variant="outline"><Link to="/admin/studio/templates">Template library</Link></Button>} />
  return <TemplateForm key={stored.id} stored={normalizeTemplate(stored)} />
}

function BuiltInNotice({ t }: { t: DrawingTemplate }) {
  const navigate = useNavigate()
  const user = useCurrentUser()
  const run = useRun()
  const duplicate = () => {
    const r = run(() => useStudio.getState().duplicateTemplate(t, user.id), 'Template duplicated as a company draft')
    if (r.ok && r.value) navigate(`/admin/studio/templates/${r.value}/edit`)
  }
  return (
    <EmptyState
      icon={<LayoutTemplate />}
      title="Built-in templates are read-only"
      description={`"${t.name}" is part of the Studio's built-in library and changes only with Studio releases. Duplicate it to make a company template you can edit and publish.`}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" asChild>
            <Link to={`/admin/studio/templates/${t.id}`}>Back to the template</Link>
          </Button>
          {t.support !== 'catalogue' && (
            <Button onClick={duplicate}>
              <Copy /> Duplicate
            </Button>
          )}
        </div>
      }
    />
  )
}

function TemplateForm({ stored }: { stored: DrawingTemplate }) {
  const navigate = useNavigate()
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const presets = useStudio((s) => s.components)
  const materials = useStudio((s) => s.materials)
  const live = useStudio((s) => s.templates.find((t) => t.id === stored.id))
  const [t, setT] = React.useState<DrawingTemplate>(stored)
  const [dirty, setDirty] = React.useState(false)
  const [releaseNotes, setReleaseNotes] = React.useState('')
  const guard = useUnsavedGuard(dirty)
  // Status and version change outside this form (publish, archive); keep them in step.
  React.useEffect(() => {
    if (!live) return
    setT((x) => (dirty ? { ...x, status: live.status, version: live.version, publishedAt: live.publishedAt, changelog: normalizeTemplate(live).changelog } : normalizeTemplate(live)))
  }, [live]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch: Partial<DrawingTemplate>, sync = false) => {
    setT((x) => {
      const next = { ...x, ...patch }
      return sync ? syncShedParameters(next) : next
    })
    setDirty(true)
  }
  const p = t.params
  const ranges: TemplateRanges | undefined = p ? (t.ranges ?? rangesAround(p)) : undefined
  const setP = (fn: (s: StructureParams) => StructureParams) => p && set({ params: fn(structuredClone(p)) })
  const model = React.useMemo(() => templateModel(t), [t])
  const gen = React.useMemo(() => generate(model), [model])
  const problem = (p && structureProblem(p)) || gen.issues.find((i) => i.severity === 'error' && i.category === 'geometry')?.message || null
  const assemblies = t.elements.filter((e): e is AssemblyElement => e.kind === 'assembly')
  const unit = t.scale === 'medium' || t.scale === 'large' ? 'm' : 'mm'

  const save = () => {
    if (!t.name.trim()) return toast.error('Enter a template name')
    if (problem) return toast.error(problem)
    const wasPublished = live?.status === 'published'
    if (run(() => useStudio.getState().saveTemplate({ ...t, name: t.name.trim() }, user.id), wasPublished ? 'Saved as a draft change. Publish it to release a new version.' : 'Template saved').ok) setDirty(false)
  }
  const publish = () => {
    if (run(() => useStudio.getState().setTemplateStatus(t.id, 'published', user.id, releaseNotes), 'Template published').ok) setReleaseNotes('')
  }
  const duplicate = () => {
    if (!live) return
    const r = run(() => useStudio.getState().duplicateTemplate(normalizeTemplate(live), user.id), 'Duplicated (from the last saved version)')
    if (r.ok && r.value) {
      guard.release()
      navigate(`/admin/studio/templates/${r.value}/edit`)
    }
  }
  const setRange = (key: keyof TemplateRanges, i: 0 | 1, v: number) => {
    if (!ranges) return
    const next = { ...ranges, [key]: (i === 0 ? [v, ranges[key][1]] : [ranges[key][0], v]) as [number, number] }
    set({ ranges: next }, true)
  }
  const rangeRow = (key: keyof TemplateRanges, label: string, u: 'm' | '' | '°') =>
    ranges && (
      <div className="grid grid-cols-[8rem_1fr_1fr] items-center gap-2">
        <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
        {([0, 1] as const).map((i) => (
          <NumberInput key={i} size="sm" unit={u} integer={u === ''} value={ranges[key][i]} min={0} max={1e6} onCommit={(v) => setRange(key, i, v)} aria-label={`${label} ${i ? 'maximum' : 'minimum'}`} />
        ))}
      </div>
    )
  const updateAssembly = (elId: string, key: string, value: ParamValue | Profile) => set({ elements: t.elements.map((e) => (e.id === elId && e.kind === 'assembly' ? { ...e, params: { ...e.params, [key]: value } } : e)) })
  const exposedOf = (elId: string) => new Set(t.parameters.flatMap((x) => (x.target.to === 'element' && x.target.element === elId ? [x.target.path.replace(/^params\./, '')] : [])))
  const expose = (el: AssemblyElement, field: ParamField, on: boolean) => {
    const fam = getFamily(el.family)
    if (!fam) return
    if (!on) return set({ parameters: t.parameters.filter((x) => !(x.target.to === 'element' && x.target.element === el.id && x.target.path === `params.${field.key}`)) })
    const add: TemplateParameter[] = []
    const taken = new Set(t.parameters.map((x) => x.key))
    const prefix = assemblies.length > 1 || taken.has(field.key) ? `${el.id}.` : ''
    // A field that depends on another one is only useful with its controlling field.
    const controller = field.when ? fam.schema.find((f) => f.key === field.when!.key) : undefined
    for (const f of [controller, field]) {
      if (!f || f.type === 'profile' || f.type === 'material' || exposedOf(el.id).has(f.key)) continue
      add.push(paramFromField(f, el.id, { unit, key: prefix + f.key }))
    }
    set({ parameters: [...t.parameters, ...add] })
  }
  const updateParam = (key: string, patch: Partial<TemplateParameter>) => set({ parameters: t.parameters.map((x) => (x.key === key ? { ...x, ...patch } : x)) })
  const insertable = presets.filter((x) => x.status === 'active' && (PRESET_USE[x.category] === 'element' || (p && PRESET_USE[x.category] === 'opening')))
  const shedKey = (x: TemplateParameter) => x.target.to === 'structure' && SHED_PARAMETER_KEYS.includes(x.key)

  return (
    <>
      {guard.dialog}
      <PageHeader
        back={{ to: `/admin/studio/templates/${t.id}`, label: 'Template details' }}
        title={t.name || 'Untitled template'}
        meta={
          <>
            <Badge tone={TEMPLATE_STATUS[t.status].tone} size="sm">{TEMPLATE_STATUS[t.status].label}</Badge>
            <Badge size="sm">v{t.version}</Badge>
            {t.basedOn && <Badge size="sm" tone="muted">Based on {t.basedOn.id} v{t.basedOn.version}</Badge>}
            {dirty && <Badge size="sm" tone="warning">Unsaved changes</Badge>}
          </>
        }
        actions={
          <>
            <Button variant="outline" onClick={duplicate}><Copy /> Duplicate</Button>
            {access.can('template.publish') && t.status !== 'archived' && <Button variant="outline" onClick={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'archived', user.id), 'Archived')}><Archive /> Archive</Button>}
            {access.can('template.publish') && <Button variant="outline" disabled={dirty || t.status === 'published'} onClick={publish} title={dirty ? 'Save first' : t.status === 'published' ? 'Already published' : undefined}><Send /> Publish</Button>}
            <Button onClick={save} disabled={!dirty}>Save template</Button>
          </>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_28rem]">
        <div className="grid min-w-0 gap-5">
          <Card>
            <CardHeader title="Template" />
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" required><Input value={t.name} onChange={(e) => set({ name: e.target.value })} maxLength={100} /></Field>
              <Field label="Category">
                <NativeSelect value={t.category} onChange={(e) => set({ category: e.target.value as TemplateCategory })}>
                  {TEMPLATE_CATEGORIES.map((c) => <option key={c} value={c}>{TEMPLATE_CATEGORY_META[c].label}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Description" className="sm:col-span-2"><Textarea rows={2} value={t.description} onChange={(e) => set({ description: e.target.value })} /></Field>
              <Field label="Scale" hint="Size class used by the library filter.">
                <NativeSelect value={t.scale} onChange={(e) => set({ scale: e.target.value as TemplateScale })}>
                  {TEMPLATE_SCALES.map((s) => <option key={s} value={s}>{SCALE_LABELS[s]}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Tags" hint="Comma separated, used by search.">
                <Input value={t.tags.join(', ')} onChange={(e) => set({ tags: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />
              </Field>
            </CardContent>
          </Card>

          {p && ranges && (
            <>
              <Card>
                <CardHeader title="Default dimensions and roof" description="New designs start from these values." />
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <Field label="Length"><NumberInput unit="m" value={p.length} min={1000} max={300000} onCommit={(v) => setP((s) => ({ ...s, length: v }))} /></Field>
                  <Field label="Width (span)"><NumberInput unit="m" value={p.width} min={1000} max={120000} onCommit={(v) => setP((s) => ({ ...s, width: v }))} /></Field>
                  <Field label="Eave height"><NumberInput unit="m" value={p.eaveHeight} min={1000} max={40000} onCommit={(v) => setP((s) => ({ ...s, eaveHeight: v }))} /></Field>
                  <Field label="Bays"><NumberInput unit="" integer value={p.bays} min={1} max={200} onCommit={(v) => setP((s) => ({ ...s, bays: v }))} /></Field>
                  <Field label="Spans" hint="Equal gable or flat spans side by side."><NumberInput unit="" integer value={p.spans ?? 1} min={1} max={8} onCommit={(v) => setP((s) => ({ ...s, spans: v }))} /></Field>
                  <Field label="Default roof" className="sm:col-span-2"><Segmented ariaLabel="Default roof" value={p.roof.type} onValueChange={(v) => setP((s) => ({ ...s, roof: { ...s.roof, type: v } }))} options={ROOFS} /></Field>
                  {p.roof.type === 'curved' ? <Field label="Rise"><NumberInput unit="m" value={p.roof.rise} min={100} max={p.width / 2} onCommit={(v) => setP((s) => ({ ...s, roof: { ...s.roof, rise: v } }))} /></Field> : <Field label="Pitch"><NumberInput unit="°" value={p.roof.pitch} min={0} max={45} step={0.5} onCommit={(v) => setP((s) => ({ ...s, roof: { ...s.roof, pitch: v } }))} /></Field>}
                  <Field label="Overhang"><NumberInput unit="mm" value={p.roof.overhang} min={0} max={5000} onCommit={(v) => setP((s) => ({ ...s, roof: { ...s.roof, overhang: v } }))} /></Field>
                  <Field label="Allowed roof types" className="sm:col-span-2">
                    <div className="flex flex-wrap gap-4">
                      {ROOFS.map((r) => (
                        <label key={r.value} className="flex items-center gap-2 text-[13px]">
                          <Checkbox checked={t.roofOptions.includes(r.value)} onCheckedChange={(c) => set({ roofOptions: c ? [...t.roofOptions, r.value] : t.roofOptions.filter((x) => x !== r.value).length ? t.roofOptions.filter((x) => x !== r.value) : t.roofOptions }, true)} /> {r.label}
                        </label>
                      ))}
                    </div>
                  </Field>
                </CardContent>
              </Card>
              <Card>
                <CardHeader title="Frames, secondary steel and cladding" description="Indicative sections and materials used by this template." />
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <Field label="Frame system"><Segmented ariaLabel="Frame system" value={p.frame.system} onValueChange={(v) => setP((s) => ({ ...s, frame: { ...s.frame, system: v } }))} options={[{ value: 'portal', label: 'Portal' }, { value: 'truss', label: 'Truss' }]} /></Field>
                  <Field label="End wall posts"><NumberInput unit="" integer value={p.endWalls.posts} min={0} max={12} onCommit={(v) => setP((s) => ({ ...s, endWalls: { ...s.endWalls, posts: v } }))} /></Field>
                  <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
                    <ProfileField label="Column" value={p.frame.column} presets={presets} category="column" onChange={(x) => setP((s) => ({ ...s, frame: { ...s.frame, column: x } }))} />
                    <ProfileField label="Rafter" value={p.frame.rafter} presets={presets} category="rafter" onChange={(x) => setP((s) => ({ ...s, frame: { ...s.frame, rafter: x } }))} />
                    <ProfileField label="Purlin" value={p.purlins.profile} presets={presets} category="purlin" onChange={(x) => setP((s) => ({ ...s, purlins: { ...s.purlins, profile: x } }))} />
                    <ProfileField label="Girt" value={p.girts.profile} presets={presets} category="girt" onChange={(x) => setP((s) => ({ ...s, girts: { ...s.girts, profile: x } }))} />
                  </div>
                  <Field label="Purlin spacing"><NumberInput unit="mm" value={p.purlins.spacing} min={100} max={6000} onCommit={(v) => setP((s) => ({ ...s, purlins: { ...s.purlins, spacing: v } }))} /></Field>
                  <Field label="Girt spacing"><NumberInput unit="mm" value={p.girts.spacing} min={100} max={6000} onCommit={(v) => setP((s) => ({ ...s, girts: { ...s.girts, spacing: v } }))} /></Field>
                  <Field label="Wall cladding"><Segmented ariaLabel="Wall cladding" value={p.cladding.walls} onValueChange={(v) => setP((s) => ({ ...s, cladding: { ...s.cladding, walls: v } }))} options={[{ value: 'full', label: 'Full' }, { value: 'partial', label: 'Partial' }, { value: 'none', label: 'Open' }]} /></Field>
                  <label className="flex items-center gap-2 self-end pb-2 text-[13px] font-medium"><Switch checked={p.skylights.enabled} onCheckedChange={(v) => setP((s) => ({ ...s, skylights: { ...s.skylights, enabled: v } }))} /> Skylights</label>
                  {(['steel', 'roof', 'wall'] as const).map((slot) => (
                    <Field key={slot} label={slot === 'steel' ? 'Steel material' : slot === 'roof' ? 'Roof sheet material' : 'Wall sheet material'}>
                      <NativeSelect value={p.materials[slot]} onChange={(e) => setP((s) => ({ ...s, materials: { ...s.materials, [slot]: e.target.value } }))}>
                        {materials.filter((m) => (m.status === 'active' || m.id === p.materials[slot]) && m.category !== 'coating').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                      </NativeSelect>
                    </Field>
                  ))}
                </CardContent>
              </Card>
              <Card>
                <CardHeader title="Prepared-for ranges" description="Designs outside these ranges are flagged for review. They are drafting ranges, not structural limits." />
                <CardContent className="grid gap-2">
                  <div className="grid grid-cols-[8rem_1fr_1fr] gap-2 text-[11px] font-semibold text-muted-foreground uppercase"><span /><span>Minimum</span><span>Maximum</span></div>
                  {rangeRow('length', 'Length', 'm')}
                  {rangeRow('width', 'Width', 'm')}
                  {rangeRow('eaveHeight', 'Eave height', 'm')}
                  {rangeRow('bays', 'Bays', '')}
                  {rangeRow('pitch', 'Roof pitch', '°')}
                </CardContent>
              </Card>
              <Card>
                <CardHeader title="Configurations" description="Named variants offered when a design is created." action={<Button size="sm" variant="outline" onClick={() => set({ configurations: [...t.configurations, { id: uid('cfg'), name: 'New configuration', description: '', patch: { cladding: { walls: 'full' } } }] })}><Plus /> Add</Button>} />
                <CardContent className="grid gap-3">
                  {t.configurations.map((c, i) => (
                    <div key={c.id} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
                      <Input value={c.name} onChange={(e) => set({ configurations: t.configurations.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} aria-label="Configuration name" />
                      <Input value={c.description} onChange={(e) => set({ configurations: t.configurations.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} placeholder="Description" aria-label="Configuration description" />
                      <NativeSelect value={(c.patch.cladding?.walls as string) ?? 'full'} onChange={(e) => set({ configurations: t.configurations.map((x, j) => (j === i ? { ...x, patch: { ...x.patch, cladding: { ...x.patch.cladding, walls: e.target.value as StructureParams['cladding']['walls'] }, girts: e.target.value === 'none' ? { sides: false, ends: false } : { sides: true, ends: true } } } : x)) })} aria-label="Walls">
                        <option value="full">Full walls</option>
                        <option value="partial">Partial walls</option>
                        <option value="none">Open sided</option>
                      </NativeSelect>
                      <Button size="icon-sm" variant="ghost" aria-label={`Remove ${c.name}`} onClick={() => set({ configurations: t.configurations.filter((_, j) => j !== i) })}><Trash2 /></Button>
                    </div>
                  ))}
                  {!t.configurations.length && <p className="text-[13px] text-muted-foreground">No configurations. Designs start from the defaults.</p>}
                </CardContent>
              </Card>
            </>
          )}

          {assemblies.length > 0 && (
            <Card>
              <CardHeader title="Parametric assemblies" description="Default values of each assembly. Tick “Ask in New Design” to make a value a template parameter." />
              <CardContent className="grid gap-4">
                {assemblies.map((el) => {
                  const fam = getFamily(el.family)
                  return (
                    <section key={el.id} className="grid gap-3 rounded-md border border-border p-3" aria-label={el.name}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-[13.5px] font-semibold">{el.name}</h3>
                        <span className="text-xs text-muted-foreground">{fam ? `${fam.label} family v${fam.version}` : `Unknown family "${el.family}"`}</span>
                      </div>
                      {fam ? <FamilyFields family={fam} params={el.params} onChange={(k, v) => updateAssembly(el.id, k, v)} lengthUnit="mm" exposed={exposedOf(el.id)} onExpose={(f, on) => expose(el, f, on)} /> : <p className="text-[13px] text-danger">This family is not available in this version of the Studio.</p>}
                    </section>
                  )
                })}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader title="Parameters asked in New Design" description="Labels and prepared-for ranges. Shed sizes take their ranges from the section above." />
            <CardContent className="grid gap-2">
              {t.parameters.length ? (
                t.parameters.map((x) => {
                  const numeric = x.kind === 'length' || x.kind === 'angle' || x.kind === 'count' || x.kind === 'number'
                  const u = x.kind === 'angle' ? '°' : x.kind === 'length' ? (x.unit ?? 'mm') : ''
                  return (
                    <div key={x.key} className="grid items-center gap-2 rounded-md border border-border p-2 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                      <Input value={x.label} onChange={(e) => updateParam(x.key, { label: e.target.value })} disabled={shedKey(x)} aria-label={`Label of ${x.key}`} className="h-8 text-[13px]" />
                      {numeric && !shedKey(x) ? (
                        ([0, 1] as const).map((i) => (
                          <NumberInput key={i} size="sm" unit={u} integer={x.kind === 'count'} value={x.range?.[i] ?? x.limit?.[i] ?? 0} min={x.limit?.[0]} max={x.limit?.[1]} onCommit={(v) => updateParam(x.key, { range: (i === 0 ? [v, x.range?.[1] ?? x.limit?.[1] ?? v] : [x.range?.[0] ?? x.limit?.[0] ?? v, v]) as [number, number] })} aria-label={`${x.label} prepared-for ${i ? 'maximum' : 'minimum'}`} />
                        ))
                      ) : (
                        <span className="text-[12.5px] text-muted-foreground sm:col-span-2">{shedKey(x) ? (x.range ? `Prepared for ${fmtParam(x, x.range[0])} to ${fmtParam(x, x.range[1])}` : 'From the shed settings') : x.kind === 'choice' ? `${x.options?.length ?? 0} options` : 'Yes or no'}</span>
                      )}
                      {shedKey(x) ? <span /> : <Button size="icon-sm" variant="ghost" aria-label={`Stop asking for ${x.label}`} onClick={() => set({ parameters: t.parameters.filter((y) => y.key !== x.key) })}><Trash2 /></Button>}
                    </div>
                  )
                })
              ) : (
                <p className="text-[13px] text-muted-foreground">No parameters. New designs start exactly as this template is drawn.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Documentation" description="Shown on the template page. List one item per line." />
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Summary" className="sm:col-span-2"><Textarea rows={2} value={t.docs.summary} onChange={(e) => set({ docs: { ...t.docs, summary: e.target.value } })} /></Field>
              <Field label="Typical uses"><Textarea rows={3} defaultValue={t.docs.uses.join('\n')} onBlur={(e) => set({ docs: { ...t.docs, uses: lines(e.target.value) } })} /></Field>
              <Field label="Notes"><Textarea rows={3} defaultValue={t.docs.notes.join('\n')} onBlur={(e) => set({ docs: { ...t.docs, notes: lines(e.target.value) } })} /></Field>
              <Field label="Limitations" className="sm:col-span-2" hint="What the template does not model or check. Family and shed limitations are added automatically."><Textarea rows={3} defaultValue={t.docs.limitations.join('\n')} onBlur={(e) => set({ docs: { ...t.docs, limitations: lines(e.target.value) } })} /></Field>
              <Field label="Support">
                <NativeSelect value={t.support} onChange={(e) => set({ support: e.target.value as DrawingTemplate['support'] })}>
                  <option value="functional">Functional: generates the complete design</option>
                  <option value="partial">Partial: part of the design is not modelled</option>
                </NativeSelect>
              </Field>
              {t.support === 'partial' && <Field label="What is not modelled"><Input value={t.supportNote ?? ''} onChange={(e) => set({ supportNote: e.target.value })} /></Field>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Default components" description={p ? 'Doors, shutters, platforms and other components included in new designs.' : 'Components included in new designs.'} />
            <CardContent className="grid gap-3">
              <ul className="grid divide-y divide-border">
                {t.elements.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2 py-2 text-[13px]">
                    <span>{e.name} <span className="text-muted-foreground">· {e.kind === 'opening' ? `${e.wall} wall, ${Math.round(e.width)} × ${Math.round(e.height)} mm` : e.kind === 'assembly' ? `${getFamily(e.family)?.label ?? e.family} assembly` : e.kind}</span></span>
                    <Button size="icon-xs" variant="ghost" aria-label={`Remove ${e.name}`} onClick={() => set({ elements: t.elements.filter((x) => x.id !== e.id), parameters: t.parameters.filter((x) => !(x.target.to === 'element' && x.target.element === e.id)) })}><Trash2 /></Button>
                  </li>
                ))}
              </ul>
              <NativeSelect value="" onChange={(e) => { const pr = insertable.find((x) => x.id === e.target.value); if (!pr) return; const el = elementFromPreset(pr, uid('el'), p ? [p.width / 2, p.length / 2, 0] : [0, 0, 0], { wall: 'front', offset: p ? p.width / 2 : 0 }); if (el) set({ elements: [...t.elements, el] }) }} aria-label="Add a component">
                <option value="">Add a component…</option>
                {insertable.map((x) => <option key={x.id} value={x.id}>{PRESET_LABELS[x.category]} · {x.name}</option>)}
              </NativeSelect>
            </CardContent>
          </Card>
        </div>
        <aside className="grid content-start gap-5 xl:sticky xl:top-24 xl:self-start">
          <Card className="overflow-hidden">
            <div className="drafting-grid h-72 border-b border-border bg-muted/30 p-3 text-foreground/80"><ModelPreview model={model} label="Template preview" /></div>
            <CardContent className="grid gap-2 pt-4 text-[13px]">
              {problem ? <p className="font-medium text-danger" role="alert">{problem}</p> : <p className="text-muted-foreground">{gen.parts.length} parts{gen.key ? ` · ridge ${metres(gen.key.ridge)} · ${gen.key.frames} frames` : ''}</p>}
              <p className="text-xs text-muted-foreground">Editing a published template creates a draft change. Publishing releases it as version {t.publishedAt ? t.version + 1 : t.version}; existing projects keep the version they were created from.</p>
              {access.can('template.publish') && t.status !== 'published' && (
                <Field label="Notes for this version" optional hint="Recorded in the version history when you publish.">
                  <Input value={releaseNotes} onChange={(e) => setReleaseNotes(e.target.value)} maxLength={200} />
                </Field>
              )}
            </CardContent>
          </Card>
          <StartingPointNotice compact />
        </aside>
      </div>
    </>
  )
}
