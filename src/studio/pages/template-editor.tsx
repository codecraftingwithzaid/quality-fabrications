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
import { NumberInput } from '../components/fields'
import { metres, ModelPreview, StudioGate, TEMPLATE_CATEGORY_META } from '../components/ui'
import { ProfileField } from '../editor/left-panel'
import { useRun, useStudioAccess } from '../hooks'
import { elementFromPreset, PRESET_LABELS, PRESET_USE } from '../model/components'
import { generate, structureProblem } from '../model/generate'
import type { RoofType, StructureParams } from '../model/types'
import { useStudio } from '../store/studio-store'
import { TEMPLATE_CATEGORIES, type DrawingTemplate, type TemplateCategory } from '../types'
import { TEMPLATE_STATUS } from './templates'

const ROOFS: { value: RoofType; label: string }[] = [{ value: 'gable', label: 'Gable' }, { value: 'mono', label: 'Mono-slope' }, { value: 'curved', label: 'Curved' }, { value: 'flat', label: 'Flat' }]

export default function TemplateEditorPage() {
  return (
    <StudioGate cap="template.edit">
      <Editor />
    </StudioGate>
  )
}

function Editor() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const stored = useStudio((s) => s.templates.find((t) => t.id === id))
  const presets = useStudio((s) => s.components)
  const materials = useStudio((s) => s.materials)
  const [t, setT] = React.useState<DrawingTemplate | null>(stored ?? null)
  const [dirty, setDirty] = React.useState(false)
  const guard = useUnsavedGuard(dirty)
  useAdminTitle(t?.name ?? 'Template')
  React.useEffect(() => {
    if (stored && !dirty) setT(stored)
  }, [stored]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!t) return <EmptyState icon={<LayoutTemplate />} title="Template not found" action={<Button asChild variant="outline"><Link to="/admin/studio/templates">Template library</Link></Button>} />
  const set = (patch: Partial<DrawingTemplate>) => {
    setT((x) => (x ? { ...x, ...patch } : x))
    setDirty(true)
  }
  const p = t.params
  const setP = (fn: (s: StructureParams) => StructureParams) => set({ params: fn(structuredClone(p)) })
  const problem = structureProblem(p)
  const gen = generate({ schema: 1, units: { display: 'mm', decimals: 0 }, setup: { scale: 100, boundary: { enabled: false, min: [0, 0], max: [0, 0] }, workElevation: 0 }, structure: p, overrides: {}, elements: t.elements, groups: [], annotations: [], layers: [], views: { floorCut: 1200, sectionY: 0, detail: { parent: 'section', center: [0, 0], size: [1, 1] }, autoDims: true }, sheets: [], meta: { createdAt: '', updatedAt: '' } })
  const save = () => {
    if (!t.name.trim()) return toast.error('Enter a template name')
    if (problem) return toast.error(problem)
    if (run(() => useStudio.getState().saveTemplate(t, user.id), stored?.status === 'published' ? 'Saved as a draft change — publish to release it as a new version' : 'Template saved').ok) setDirty(false)
  }
  const range = (key: keyof DrawingTemplate['ranges'], label: string, unit: 'm' | '' | '°') => (
    <div className="grid grid-cols-[8rem_1fr_1fr] items-center gap-2">
      <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
      {[0, 1].map((i) => (
        <NumberInput key={i} size="sm" unit={unit} integer={unit === ''} value={t.ranges[key][i]!} min={0} max={1e6} onCommit={(v) => set({ ranges: { ...t.ranges, [key]: (i === 0 ? [v, t.ranges[key][1]] : [t.ranges[key][0], v]) as [number, number] } })} aria-label={`${label} ${i ? 'maximum' : 'minimum'}`} />
      ))}
    </div>
  )
  const insertable = presets.filter((x) => x.status === 'active' && (PRESET_USE[x.category] === 'opening' || PRESET_USE[x.category] === 'element'))
  return (
    <>
      {guard.dialog}
      <PageHeader
        back={{ to: '/admin/studio/templates', label: 'Template library' }}
        title={t.name || 'Untitled template'}
        meta={<><Badge tone={TEMPLATE_STATUS[t.status].tone} size="sm">{TEMPLATE_STATUS[t.status].label}</Badge><Badge size="sm">v{t.version}</Badge>{dirty && <Badge size="sm" tone="warning">Unsaved changes</Badge>}</>}
        actions={
          <>
            <Button variant="outline" onClick={() => { const nid = run(() => useStudio.getState().duplicateTemplate(t.id, user.id), 'Duplicated').value; if (nid) { guard.release(); navigate(`/admin/studio/templates/${nid}`) } }}><Copy /> Duplicate</Button>
            {access.can('template.publish') && t.status !== 'archived' && <Button variant="outline" onClick={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'archived', user.id), 'Archived')}><Archive /> Archive</Button>}
            {access.can('template.publish') && <Button variant="outline" disabled={dirty || t.status === 'published'} onClick={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'published', user.id), 'Template published')} title={dirty ? 'Save first' : undefined}><Send /> Publish</Button>}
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
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Default dimensions and roof" description="New designs start from these values." />
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Length"><NumberInput unit="m" value={p.length} min={1000} max={300000} onCommit={(v) => setP((s) => ({ ...s, length: v }))} /></Field>
              <Field label="Width (span)"><NumberInput unit="m" value={p.width} min={1000} max={120000} onCommit={(v) => setP((s) => ({ ...s, width: v }))} /></Field>
              <Field label="Eave height"><NumberInput unit="m" value={p.eaveHeight} min={1000} max={40000} onCommit={(v) => setP((s) => ({ ...s, eaveHeight: v }))} /></Field>
              <Field label="Bays"><NumberInput unit="" integer value={p.bays} min={1} max={200} onCommit={(v) => setP((s) => ({ ...s, bays: v }))} /></Field>
              <Field label="Default roof" className="sm:col-span-2"><Segmented ariaLabel="Default roof" value={p.roof.type} onValueChange={(v) => setP((s) => ({ ...s, roof: { ...s.roof, type: v } }))} options={ROOFS} /></Field>
              {p.roof.type === 'curved' ? <Field label="Rise"><NumberInput unit="m" value={p.roof.rise} min={100} max={p.width / 2} onCommit={(v) => setP((s) => ({ ...s, roof: { ...s.roof, rise: v } }))} /></Field> : <Field label="Pitch"><NumberInput unit="°" value={p.roof.pitch} min={0} max={45} step={0.5} onCommit={(v) => setP((s) => ({ ...s, roof: { ...s.roof, pitch: v } }))} /></Field>}
              <Field label="Overhang"><NumberInput unit="mm" value={p.roof.overhang} min={0} max={5000} onCommit={(v) => setP((s) => ({ ...s, roof: { ...s.roof, overhang: v } }))} /></Field>
              <Field label="Allowed roof types" className="sm:col-span-2">
                <div className="flex flex-wrap gap-4">
                  {ROOFS.map((r) => (
                    <label key={r.value} className="flex items-center gap-2 text-[13px]">
                      <Checkbox checked={t.roofOptions.includes(r.value)} onCheckedChange={(c) => set({ roofOptions: c ? [...t.roofOptions, r.value] : t.roofOptions.filter((x) => x !== r.value).length ? t.roofOptions.filter((x) => x !== r.value) : t.roofOptions })} /> {r.label}
                    </label>
                  ))}
                </div>
              </Field>
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Frames, secondary steel and cladding" description="Component and material presets used by this template." />
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Frame system"><Segmented ariaLabel="Frame system" value={p.frame.system} onValueChange={(v) => setP((s) => ({ ...s, frame: { ...s.frame, system: v } }))} options={[{ value: 'portal', label: 'Portal' }, { value: 'truss', label: 'Truss' }]} /></Field>
              <Field label="End wall posts"><NumberInput unit="" integer value={p.endWalls.posts} min={0} max={12} onCommit={(v) => setP((s) => ({ ...s, endWalls: { ...s.endWalls, posts: v } }))} /></Field>
              <div className="sm:col-span-2 grid gap-2 sm:grid-cols-2">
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
                    {materials.filter((m) => m.status === 'active' && m.category !== 'coating').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </NativeSelect>
                </Field>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Allowed ranges" description="Designs outside these ranges are flagged for review. They are drawing ranges, not structural limits." />
            <CardContent className="grid gap-2">
              <div className="grid grid-cols-[8rem_1fr_1fr] gap-2 text-[11px] font-semibold text-muted-foreground uppercase"><span /><span>Minimum</span><span>Maximum</span></div>
              {range('length', 'Length', 'm')}
              {range('width', 'Width', 'm')}
              {range('eaveHeight', 'Eave height', 'm')}
              {range('bays', 'Bays', '')}
              {range('pitch', 'Roof pitch', '°')}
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
              {!t.configurations.length && <p className="text-[13px] text-muted-foreground">No configurations — designs start from the defaults.</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Default components" description="Doors, shutters, platforms and other components included in new designs." />
            <CardContent className="grid gap-3">
              <ul className="grid divide-y divide-border">
                {t.elements.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2 py-2 text-[13px]">
                    <span>{e.name} <span className="text-muted-foreground">· {e.kind === 'opening' ? `${e.wall} wall, ${Math.round(e.width)} × ${Math.round(e.height)} mm` : e.kind}</span></span>
                    <Button size="icon-xs" variant="ghost" aria-label={`Remove ${e.name}`} onClick={() => set({ elements: t.elements.filter((x) => x.id !== e.id) })}><Trash2 /></Button>
                  </li>
                ))}
              </ul>
              <NativeSelect value="" onChange={(e) => { const pr = insertable.find((x) => x.id === e.target.value); if (!pr) return; const el = elementFromPreset(pr, uid('el'), [p.width / 2, p.length / 2, 0], { wall: 'front', offset: p.width / 2 }); if (el) set({ elements: [...t.elements, el] }) }} aria-label="Add a component">
                <option value="">Add a component…</option>
                {insertable.map((x) => <option key={x.id} value={x.id}>{PRESET_LABELS[x.category]} — {x.name}</option>)}
              </NativeSelect>
            </CardContent>
          </Card>
        </div>
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <Card className="overflow-hidden">
            <div className="drafting-grid h-72 border-b border-border bg-muted/30 p-3 text-foreground/80"><ModelPreview structure={p} elements={t.elements} label="Template preview" /></div>
            <CardContent className="grid gap-2 pt-4 text-[13px]">
              {problem ? <p className="font-medium text-danger">{problem}</p> : <p className="text-muted-foreground">{gen.parts.length} parts · ridge {metres(gen.key?.ridge ?? 0)} · {gen.key?.frames} frames</p>}
              <p className="text-xs text-muted-foreground">Editing a published template creates a draft change. Publishing releases it as version {t.publishedAt ? t.version + 1 : t.version}; existing projects keep the version they were created from.</p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  )
}
