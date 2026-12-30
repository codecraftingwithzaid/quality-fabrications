import * as React from 'react'
import { Archive, ArchiveRestore, Copy, Palette, Pencil, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Card, EmptyState } from '@/components/ui/surface'
import { DemoNote, PageHeader } from '@/admin/components/bits'
import { KeyValueEditor } from '@/admin/components/editors'
import { FilterSelect, SearchField, StatusTabs, Toolbar } from '@/admin/components/filters'
import { useCurrentUser } from '@/admin/lib/session'
import { useAdminTitle } from '@/lib/seo'
import { cn, formatINR, uid } from '@/lib/utils'
import { NumberInput } from '../components/fields'
import { StudioGate } from '../components/ui'
import { useRun, useStudioAccess } from '../hooks'
import { useStudio } from '../store/studio-store'
import { FINISHES, MATERIAL_CATEGORIES, PRICE_UNITS, TEXTURES, type MaterialCategory, type PriceUnit, type StudioMaterial } from '../types'

export const MATERIAL_CATEGORY_LABEL: Record<MaterialCategory, string> = {
  'mild-steel': 'Mild steel', 'stainless-steel': 'Stainless steel', 'galvanised-steel': 'Galvanised steel', aluminium: 'Aluminium', 'roofing-sheet': 'Roofing sheets', 'wall-panel': 'Wall panels', glass: 'Glass', concrete: 'Concrete', coating: 'Paint & protective coatings', other: 'Other materials' }
const UNIT_LABEL: Record<PriceUnit, string> = { kg: 'per kg', m: 'per metre', m2: 'per m²', m3: 'per m³', nos: 'per piece' }

export default function MaterialsPage() {
  useAdminTitle('Materials & finishes')
  return (
    <StudioGate>
      <Materials />
    </StudioGate>
  )
}

/** Swatch that suggests the finish and texture (appearance only). */
export function Swatch({ v, className }: { v: StudioMaterial['visual']; className?: string }) {
  const pattern = v.texture === 'trapezoidal' ? 'repeating-linear-gradient(90deg, rgb(0 0 0 / 0.16) 0 3px, transparent 3px 14px)' : v.texture === 'corrugated' ? 'repeating-linear-gradient(90deg, rgb(0 0 0 / 0.12), transparent 4px, rgb(255 255 255 / 0.18) 8px)' : v.texture === 'brushed' ? 'repeating-linear-gradient(0deg, rgb(255 255 255 / 0.12) 0 1px, transparent 1px 3px)' : v.texture === 'checker' ? 'repeating-linear-gradient(45deg, rgb(0 0 0 / 0.15) 0 2px, transparent 2px 9px)' : v.texture === 'concrete' || v.texture === 'spangle' ? 'radial-gradient(rgb(0 0 0 / 0.12) 1px, transparent 1.5px)' : 'none'
  const sheen = v.metalness > 0.5 ? 'linear-gradient(135deg, rgb(255 255 255 / 0.35), transparent 45%, rgb(0 0 0 / 0.18))' : 'linear-gradient(135deg, rgb(255 255 255 / 0.12), transparent 60%)'
  return <span aria-hidden className={cn('block rounded-md border border-border-strong', className)} style={{ backgroundColor: v.colour, backgroundImage: `${sheen}, ${pattern}`, backgroundSize: v.texture === 'concrete' || v.texture === 'spangle' ? 'auto, 6px 6px' : undefined, opacity: v.opacity < 1 ? 0.55 + v.opacity * 0.45 : 1 }} />
}

function Materials() {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const materials = useStudio((s) => s.materials)
  const [tab, setTab] = React.useState<'active' | 'archived'>('active')
  const [category, setCategory] = React.useState('all')
  const [q, setQ] = React.useState('')
  const [editing, setEditing] = React.useState<StudioMaterial | null>(null)
  const rows = materials.filter((m) => m.status === tab && (category === 'all' || m.category === category) && (!q.trim() || `${m.name} ${m.description}`.toLowerCase().includes(q.trim().toLowerCase())))
  return (
    <>
      <PageHeader title="Materials & finishes" description="Engineering data (density, thickness, your own properties) is kept apart from appearance (colour, finish, texture). Weights use density only." actions={access.can('library.edit') && <Button onClick={() => setEditing({ id: uid('mat'), name: '', category: 'mild-steel', description: '', engineering: { properties: [] }, visual: { colour: '#8a8f96', finish: 'matte', texture: 'none', roughness: 0.6, metalness: 0.3, opacity: 1 }, status: 'active', updatedAt: '' })}><Plus /> New material</Button>} />
      <DemoNote className="mb-5">No grades, strengths or code properties are assumed. Add properties from your supplier data sheets; price references are optional and are never used to price drawings.</DemoNote>
      <Card className="mb-5">
        <StatusTabs value={tab} onChange={setTab} tabs={[{ value: 'active', label: 'Active', count: materials.filter((m) => m.status === 'active').length }, { value: 'archived', label: 'Archived', count: materials.filter((m) => m.status === 'archived').length }]} />
        <Toolbar className="border-t border-b-0">
          <SearchField value={q} onChange={setQ} placeholder="Search materials…" />
          <FilterSelect label="Category" value={category} onChange={setCategory} options={MATERIAL_CATEGORIES.map((c) => ({ value: c, label: MATERIAL_CATEGORY_LABEL[c] }))} />
        </Toolbar>
      </Card>
      {rows.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((m) => (
            <Card key={m.id} className="flex flex-col p-4">
              <div className="flex items-start gap-3">
                <Swatch v={m.visual} className="size-14 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{m.name}</p>
                  <p className="text-xs text-muted-foreground">{MATERIAL_CATEGORY_LABEL[m.category]}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1"><Badge size="sm" tone="muted">{m.visual.finish}</Badge>{m.visual.texture !== 'none' && <Badge size="sm" tone="muted">{m.visual.texture}</Badge>}</div>
                </div>
              </div>
              <p className="mt-3 line-clamp-2 text-[13px] text-muted-foreground">{m.description}</p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-[12.5px]">
                <div><dt className="text-muted-foreground">Density</dt><dd className="font-semibold tabular-nums">{m.engineering.density ? `${m.engineering.density} kg/m³` : 'Not set'}</dd></div>
                <div><dt className="text-muted-foreground">Thickness</dt><dd className="font-semibold tabular-nums">{m.engineering.thickness ? `${m.engineering.thickness} mm` : '—'}</dd></div>
                <div className="col-span-2"><dt className="text-muted-foreground">Price reference</dt><dd className="font-semibold tabular-nums">{m.price ? `${formatINR(m.price.amount)} ${UNIT_LABEL[m.price.unit]}` : 'Not set'}</dd></div>
              </dl>
              {access.can('library.edit') && (
                <div className="mt-auto flex gap-1 pt-3">
                  <Button size="sm" variant="outline" onClick={() => setEditing(structuredClone(m))}><Pencil /> Edit</Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Duplicate ${m.name}`} onClick={() => run(() => useStudio.getState().duplicateMaterial(m.id, user.id), 'Duplicated')}><Copy /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label={m.status === 'active' ? `Archive ${m.name}` : `Restore ${m.name}`} onClick={() => run(() => useStudio.getState().setMaterialStatus(m.id, m.status === 'active' ? 'archived' : 'active', user.id), m.status === 'active' ? 'Archived — designs using it will show a warning' : 'Restored')}>{m.status === 'active' ? <Archive /> : <ArchiveRestore />}</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <Card><EmptyState icon={<Palette />} title="No materials" description="Change the filters or add a material." /></Card>
      )}
      {editing && <MaterialSheet material={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function MaterialSheet({ material, onClose }: { material: StudioMaterial; onClose: () => void }) {
  const user = useCurrentUser()
  const run = useRun()
  const [m, setM] = React.useState(material)
  const eng = (p: Partial<StudioMaterial['engineering']>) => setM({ ...m, engineering: { ...m.engineering, ...p } })
  const vis = (p: Partial<StudioMaterial['visual']>) => setM({ ...m, visual: { ...m.visual, ...p } })
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined}>
        <div className="flex items-center gap-3 border-b border-border px-5 py-4 pr-12">
          <Swatch v={m.visual} className="size-10" />
          <h2 className="font-display text-lg font-semibold">{material.name ? 'Edit material' : 'New material'}</h2>
        </div>
        <div className="thin-scrollbar grid flex-1 content-start gap-5 overflow-y-auto p-5">
          <div className="grid gap-4">
            <Field label="Name" required><Input value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} /></Field>
            <Field label="Category">
              <NativeSelect value={m.category} onChange={(e) => setM({ ...m, category: e.target.value as MaterialCategory })}>
                {MATERIAL_CATEGORIES.map((c) => <option key={c} value={c}>{MATERIAL_CATEGORY_LABEL[c]}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Description"><Textarea rows={2} value={m.description} onChange={(e) => setM({ ...m, description: e.target.value })} /></Field>
          </div>
          <fieldset className="grid gap-4 rounded-lg border border-border p-4">
            <legend className="px-1 text-[13px] font-semibold">Engineering data</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Density" optional hint="kg/m³ — used for approximate weights"><NumberInput unit="kg/m³" value={m.engineering.density ?? 0} min={0} max={30000} onCommit={(v) => eng({ density: v || undefined })} /></Field>
              <Field label="Thickness" optional hint="Sheets and plates"><NumberInput unit="mm" value={m.engineering.thickness ?? 0} min={0} max={1000} onCommit={(v) => eng({ thickness: v || undefined })} /></Field>
            </div>
            <Field label="Properties" hint="Your own data, e.g. grade from the mill certificate. Not used in calculations."><KeyValueEditor value={m.engineering.properties} onChange={(v) => eng({ properties: v })} keyLabel="Property" valueLabel="Value" /></Field>
          </fieldset>
          <fieldset className="grid gap-4 rounded-lg border border-border p-4">
            <legend className="px-1 text-[13px] font-semibold">Appearance</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Colour"><div className="flex items-center gap-2"><input type="color" value={m.visual.colour} onChange={(e) => vis({ colour: e.target.value })} className="h-9 w-14 rounded border border-input bg-background p-0.5" aria-label="Colour" /><Input value={m.visual.colour} onChange={(e) => /^#[0-9a-f]{6}$/i.test(e.target.value) && vis({ colour: e.target.value })} className="font-mono" aria-label="Colour hex" /></div></Field>
              <Field label="Finish"><NativeSelect value={m.visual.finish} onChange={(e) => vis({ finish: e.target.value as StudioMaterial['visual']['finish'] })}>{FINISHES.map((f) => <option key={f} value={f}>{f}</option>)}</NativeSelect></Field>
              <Field label="Texture"><NativeSelect value={m.visual.texture} onChange={(e) => vis({ texture: e.target.value as StudioMaterial['visual']['texture'] })}>{TEXTURES.map((t) => <option key={t} value={t}>{t}</option>)}</NativeSelect></Field>
              <Field label="Opacity"><NumberInput unit="" value={m.visual.opacity} min={0.05} max={1} step={0.05} decimals={2} onCommit={(v) => vis({ opacity: v })} /></Field>
              <Field label="Roughness" hint="0 glossy – 1 matte"><NumberInput unit="" value={m.visual.roughness} min={0} max={1} step={0.05} decimals={2} onCommit={(v) => vis({ roughness: v })} /></Field>
              <Field label="Metalness" hint="0 – 1"><NumberInput unit="" value={m.visual.metalness} min={0} max={1} step={0.05} decimals={2} onCommit={(v) => vis({ metalness: v })} /></Field>
            </div>
          </fieldset>
          <fieldset className="grid gap-4 rounded-lg border border-border p-4">
            <legend className="px-1 text-[13px] font-semibold">Price reference</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Amount" optional><NumberInput unit="₹" value={m.price?.amount ?? 0} min={0} max={1e9} onCommit={(v) => setM({ ...m, price: v ? { amount: v, unit: m.price?.unit ?? 'kg' } : undefined })} /></Field>
              <Field label="Unit"><NativeSelect value={m.price?.unit ?? 'kg'} onChange={(e) => setM({ ...m, price: m.price ? { ...m.price, unit: e.target.value as NonNullable<StudioMaterial['price']>['unit'] } : undefined })} disabled={!m.price}>{PRICE_UNITS.map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}</NativeSelect></Field>
            </div>
          </fieldset>
        </div>
        <div className="flex justify-end gap-2 border-t border-border p-4">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!m.name.trim()} onClick={() => run(() => useStudio.getState().saveMaterial(m, user.id), 'Material saved').ok && onClose()}>Save material</Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
