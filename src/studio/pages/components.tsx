import * as React from 'react'
import { Archive, ArchiveRestore, Boxes, Copy, Pencil, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Sheet, SheetContent } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Card } from '@/components/ui/surface'
import { PageHeader } from '@/admin/components/bits'
import { DataTable, type Column } from '@/admin/components/data-table'
import { FilterSelect, SearchField, StatusTabs, Toolbar } from '@/admin/components/filters'
import { useCurrentUser } from '@/admin/lib/session'
import { useAdminTitle } from '@/lib/seo'
import { uid } from '@/lib/utils'
import { NumberInput } from '../components/fields'
import { StudioGate } from '../components/ui'
import { ProfileEditor } from '../editor/left-panel'
import { useRun, useStudioAccess, useStudioLookups } from '../hooks'
import { PRESET_GROUPS, PRESET_LABELS, PRESET_PARAMS, PRESET_USE, presetRules } from '../model/components'
import { profileLabel, profileOutline } from '../model/profiles'
import type { Profile } from '../model/types'
import { useStudio } from '../store/studio-store'
import { PRESET_CATEGORIES, type ComponentPreset, type PresetCategory } from '../types'

export default function ComponentsPage() {
  useAdminTitle('Component library')
  return (
    <StudioGate>
      <ComponentLibrary />
    </StudioGate>
  )
}

const groupOf = (c: PresetCategory) => PRESET_GROUPS.find((g) => g.categories.includes(c))?.label ?? ''

function ProfileGlyph({ profile }: { profile: Profile }) {
  const o = profileOutline(profile)
  const xs = o.map((p) => p[0])
  const ys = o.map((p) => p[1])
  const s = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 0.6
  return (
    <svg viewBox={`${-s} ${-s} ${s * 2} ${s * 2}`} className="size-9 shrink-0 rounded border border-border bg-muted/50 text-foreground/80" aria-hidden>
      <polygon points={o.map((p) => `${p[0]},${-p[1]}`).join(' ')} fill="currentColor" fillOpacity={0.15} stroke="currentColor" strokeWidth={s * 0.03} />
    </svg>
  )
}

function ComponentLibrary() {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const presets = useStudio((s) => s.components)
  const { material } = useStudioLookups()
  const [tab, setTab] = React.useState<'active' | 'archived'>('active')
  const [group, setGroup] = React.useState('all')
  const [q, setQ] = React.useState('')
  const [editing, setEditing] = React.useState<ComponentPreset | null>(null)
  const rows = presets.filter((p) => p.status === tab && (group === 'all' || groupOf(p.category) === group) && (!q.trim() || `${p.name} ${p.description} ${PRESET_LABELS[p.category]}`.toLowerCase().includes(q.trim().toLowerCase())))
  const columns: Column<ComponentPreset>[] = [
    { id: 'name', header: 'Component', sort: (p) => p.name, cell: (p) => <div className="flex items-center gap-3">{p.profile ? <ProfileGlyph profile={p.profile} /> : <span className="grid size-9 shrink-0 place-items-center rounded border border-border bg-muted/50 text-muted-foreground"><Boxes className="size-4" /></span>}<div className="min-w-0"><p className="truncate font-semibold">{p.name}</p><p className="truncate text-xs text-muted-foreground">{p.description}</p></div></div> },
    { id: 'category', header: 'Type', sort: (p) => PRESET_CATEGORIES.indexOf(p.category), cell: (p) => <div><p>{PRESET_LABELS[p.category]}</p><p className="text-xs text-muted-foreground">{groupOf(p.category)}</p></div> },
    { id: 'params', header: 'Parameters', hideBelow: 'lg', cell: (p) => <span className="text-[12.5px] text-muted-foreground tabular-nums">{p.profile ? profileLabel(p.profile) : Object.entries(p.params).filter(([, v]) => typeof v === 'number').map(([k, v]) => `${k} ${v}`).join(' · ') || '—'}</span> },
    { id: 'material', header: 'Material', hideBelow: 'xl', cell: (p) => <span className="text-muted-foreground">{p.materialId ? (material.get(p.materialId)?.name ?? 'Missing material') : '—'}</span> },
    { id: 'use', header: 'Used as', hideBelow: 'md', cell: (p) => <Badge size="sm" tone="muted">{PRESET_USE[p.category] === 'opening' ? 'Wall opening' : PRESET_USE[p.category] === 'element' || PRESET_USE[p.category] === 'plate' ? 'Insertable component' : 'Structure setting'}</Badge> },
    {
      id: 'actions', header: <span className="sr-only">Actions</span>, align: 'right', cell: (p) => access.can('library.edit') ? (
        <div className="flex justify-end gap-1">
          <Button size="icon-sm" variant="ghost" aria-label={`Edit ${p.name}`} onClick={() => setEditing(structuredClone(p))}><Pencil /></Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Duplicate ${p.name}`} onClick={() => run(() => useStudio.getState().duplicatePreset(p.id, user.id), 'Duplicated')}><Copy /></Button>
          <Button size="icon-sm" variant="ghost" aria-label={p.status === 'active' ? `Archive ${p.name}` : `Restore ${p.name}`} onClick={() => run(() => useStudio.getState().setPresetStatus(p.id, p.status === 'active' ? 'archived' : 'active', user.id), p.status === 'active' ? 'Archived' : 'Restored')}>{p.status === 'active' ? <Archive /> : <ArchiveRestore />}</Button>
        </div>
      ) : null,
    },
  ]
  return (
    <>
      <PageHeader title="Component library" description="Structural members, roof, building and supporting components. Presets carry parameters, a material and validation ranges; they are geometry presets, not designed members." actions={access.can('library.edit') && <Button onClick={() => setEditing({ id: uid('cp'), category: 'column', name: '', description: '', params: {}, profile: { shape: 'I', d: 300, b: 150, t: 7, tf: 10 }, rules: {}, metadata: {}, status: 'active', updatedAt: '' })}><Plus /> New component</Button>} />
      <Card>
        <StatusTabs value={tab} onChange={setTab} tabs={[{ value: 'active', label: 'Active', count: presets.filter((p) => p.status === 'active').length }, { value: 'archived', label: 'Archived', count: presets.filter((p) => p.status === 'archived').length }]} />
        <Toolbar className="border-t">
          <SearchField value={q} onChange={setQ} placeholder="Search components…" />
          <FilterSelect label="Group" value={group} onChange={setGroup} options={PRESET_GROUPS.map((g) => ({ value: g.label, label: g.label }))} />
        </Toolbar>
        <DataTable rows={rows} columns={columns} rowKey={(p) => p.id} pageSize={20} caption="Component presets" initialSort={{ id: 'category', dir: 'asc' }} mobileCard={(p) => <div><p className="font-semibold">{p.name}</p><p className="text-xs text-muted-foreground">{PRESET_LABELS[p.category]} · {p.profile ? profileLabel(p.profile) : groupOf(p.category)}</p></div>} onRowClick={access.can('library.edit') ? (p) => setEditing(structuredClone(p)) : undefined} empty={{ icon: <Boxes />, title: 'No components', description: 'Change the filters or add a component.' }} />
      </Card>
      {editing && <PresetSheet preset={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function PresetSheet({ preset, onClose }: { preset: ComponentPreset; onClose: () => void }) {
  const user = useCurrentUser()
  const run = useRun()
  const materials = useStudio((s) => s.materials)
  const [p, setP] = React.useState(preset)
  const use = PRESET_USE[p.category]
  const specs = PRESET_PARAMS[p.category]
  const rules = presetRules(p)
  const bad = specs.filter((s) => s.kind !== 'boolean').find((s) => {
    const v = Number(p.params[s.key] ?? NaN)
    const r = rules[s.key]
    return !Number.isFinite(v) || (r?.min !== undefined && v < r.min) || (r?.max !== undefined && v > r.max)
  })
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined}>
        <div className="border-b border-border px-5 py-4 pr-12">
          <h2 className="font-display text-lg font-semibold">{preset.name ? 'Edit component' : 'New component'}</h2>
        </div>
        <div className="thin-scrollbar grid flex-1 content-start gap-4 overflow-y-auto p-5">
          <Field label="Name" required><Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
          <Field label="Type">
            <NativeSelect value={p.category} onChange={(e) => { const c = e.target.value as PresetCategory; setP({ ...p, category: c, profile: PRESET_USE[c] === 'profile' ? (p.profile ?? { shape: 'I', d: 300, b: 150, t: 7, tf: 10 }) : undefined, params: Object.fromEntries(PRESET_PARAMS[c].map((s) => [s.key, s.kind === 'boolean' ? true : (s.min ?? 0) + ((s.max ?? 1000) - (s.min ?? 0)) * 0.1])) }) }} disabled={!!preset.name}>
              {PRESET_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.categories.map((c) => <option key={c} value={c}>{PRESET_LABELS[c]}</option>)}
                </optgroup>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Description"><Textarea rows={2} value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} /></Field>
          {use === 'profile' && p.profile && (
            <Field label="Section (indicative)"><ProfileEditor value={p.profile} onChange={(profile) => setP({ ...p, profile })} /></Field>
          )}
          {p.category === 'truss' && (
            <Field label="Truss role">
              <NativeSelect value={String(p.params.role ?? 'chord')} onChange={(e) => setP({ ...p, params: { ...p.params, role: e.target.value } })}>
                <option value="chord">Chord</option>
                <option value="web">Web member</option>
              </NativeSelect>
            </Field>
          )}
          {specs.map((s) =>
            s.kind === 'boolean' ? (
              <label key={s.key} className="flex items-center justify-between text-[13px] font-medium">{s.label}<Switch checked={p.params[s.key] !== false} onCheckedChange={(v) => setP({ ...p, params: { ...p.params, [s.key]: v } })} /></label>
            ) : (
              <Field key={s.key} label={s.label} hint={rules[s.key] ? `Allowed ${rules[s.key]!.min ?? 0} – ${rules[s.key]!.max ?? '∞'} ${s.unit ?? ''}` : undefined}>
                <NumberInput unit={s.unit === 'mm' ? 'mm' : s.unit === '°' ? '°' : ''} integer={s.unit === ''} value={Number(p.params[s.key] ?? 0)} min={rules[s.key]?.min} max={rules[s.key]?.max} onCommit={(v) => setP({ ...p, params: { ...p.params, [s.key]: v } })} />
              </Field>
            ),
          )}
          {specs.some((s) => s.kind !== 'boolean') && (
            <details className="rounded-md border border-border p-3 text-[13px]">
              <summary className="cursor-pointer font-semibold">Validation ranges</summary>
              <div className="mt-3 grid gap-2">
                {specs.filter((s) => s.kind !== 'boolean').map((s) => (
                  <div key={s.key} className="grid grid-cols-[1fr_6rem_6rem] items-center gap-2">
                    <span className="text-muted-foreground">{s.label}</span>
                    <NumberInput size="sm" unit="" value={rules[s.key]?.min ?? 0} min={0} max={1e6} onCommit={(v) => setP({ ...p, rules: { ...p.rules, [s.key]: { ...rules[s.key], min: v } } })} aria-label={`${s.label} minimum`} />
                    <NumberInput size="sm" unit="" value={rules[s.key]?.max ?? 0} min={0} max={1e7} onCommit={(v) => setP({ ...p, rules: { ...p.rules, [s.key]: { ...rules[s.key], max: v } } })} aria-label={`${s.label} maximum`} />
                  </div>
                ))}
              </div>
            </details>
          )}
          {use !== 'roof' && (
            <Field label="Material">
              <NativeSelect value={p.materialId ?? ''} onChange={(e) => setP({ ...p, materialId: e.target.value || undefined })}>
                <option value="">Use the structure default</option>
                {materials.filter((m) => m.status === 'active' && m.category !== 'coating').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </NativeSelect>
            </Field>
          )}
          <Field label="Supplier / reference" optional>
            <Input value={p.metadata.reference ?? ''} onChange={(e) => setP({ ...p, metadata: { ...p.metadata, reference: e.target.value } })} placeholder="Catalogue code, supplier…" />
          </Field>
          {bad && <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{bad.label} is outside its allowed range.</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-border p-4">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!p.name.trim() || !!bad} onClick={() => run(() => useStudio.getState().savePreset(p, user.id), 'Component saved').ok && onClose()}>Save component</Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
