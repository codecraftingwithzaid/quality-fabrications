import * as React from 'react'
import { toast } from 'sonner'
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, Boxes, Copy, Eye, EyeOff, Group, Lock, LockOpen, Plus, RotateCcw, Scissors, Trash2, Ungroup, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented, Switch } from '@/components/ui/controls'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Tooltip } from '@/components/ui/menu'
import { cn, uid } from '@/lib/utils'
import { FamilyFields } from '../components/family-fields'
import { NumberInput, ParamRow } from '../components/fields'
import { ELEMENT_FIELDS, getPath, setPath, translateElement } from '../model/components'
import { elementFromPart, explodeAssembly } from '../model/explode'
import { getFamily } from '../model/families'
import { CATEGORY_LABELS, LAYER } from '../model/generate'
import { add, bbox2, dist, norm, sub, type Box2 } from '../model/math'
import { profileLabel } from '../model/profiles'
import { componentSchedule } from '../model/schedule'
import { boundsOf, shapeCorners } from '../model/shapes'
import { DISPLAY_UNITS, formatLength, formatWeight, scaleLabel, STANDARD_SCALES } from '../model/units'
import { BASIS, proj, projectionOf, VIEW_LABELS } from '../model/views'
import { VIEW_KEYS, type Annotation, type AssemblyElement, type DesignModel, type Element, type Part, type V3, type WallSide } from '../model/types'
import { useEditor } from '../store/editor-store'
import { useStudio } from '../store/studio-store'
import { ProfileField } from './left-panel'
import { generateCached, useGenerated, useSelectionInfo, useValidation } from './state'

export function PropertiesPanel() {
  const model = useEditor((s) => s.model)
  const { elements, parts, annotations } = useSelectionInfo()
  if (!model) return null
  const total = elements.length + parts.length + annotations.length
  return (
    <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto">
      <div className="sticky top-0 z-10 border-b border-border bg-card/95 px-3 py-2.5 backdrop-blur">
        <p className="eyebrow text-[10px] text-muted-foreground">Properties</p>
        <p className="truncate text-[13.5px] font-semibold">{total === 0 ? 'Design model' : total === 1 ? (elements[0]?.name ?? parts[0]?.label ?? annotationName(annotations[0]!)) : `${total} items selected`}</p>
      </div>
      {total === 0 && <ModelProperties model={model} />}
      {total === 1 && elements[0] && <ElementProperties key={elements[0].id} el={elements[0]} />}
      {total === 1 && parts[0] && <PartProperties key={parts[0].id} part={parts[0]} />}
      {total === 1 && annotations[0] && <AnnotationProperties key={annotations[0].id} a={annotations[0]} />}
      {total > 1 && <MultiProperties />}
    </div>
  )
}

const annotationName = (a: Annotation) => (a.type === 'dim-linear' ? 'Linear dimension' : a.type === 'dim-angular' ? 'Angular dimension' : a.type === 'dim-radial' ? 'Radial dimension' : a.type === 'text' ? 'Text' : a.type === 'leader' ? 'Leader' : 'Callout')

function Block({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2 border-b border-border px-3 py-3">
      {title && <h3 className="text-[11.5px] font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>}
      {children}
    </section>
  )
}

function useUnits() {
  return useEditor((s) => s.model?.units.display ?? 'mm')
}

function Vec({ label, value, onChange, disabled }: { label: string; value: V3; onChange: (v: V3) => void; disabled?: boolean }) {
  const unit = useUnits()
  return (
    <div className="grid gap-1">
      <span className="text-[12px] font-medium text-muted-foreground">{label}</span>
      <div className="grid grid-cols-3 gap-1">
        {(['X', 'Y', 'Z'] as const).map((ax, i) => (
          <label key={ax} className="grid gap-0.5 text-[10.5px] font-semibold text-subtle-foreground">
            {ax}
            <NumberInput size="sm" unit={unit} value={value[i]!} min={-1e7} max={1e7} disabled={disabled} onCommit={(v) => onChange(value.map((x, j) => (j === i ? v : x)) as V3)} aria-label={`${label} ${ax}`} />
          </label>
        ))}
      </div>
    </div>
  )
}

function Rot({ value, onChange, disabled }: { value: V3; onChange: (v: V3) => void; disabled?: boolean }) {
  return (
    <div className="grid gap-1">
      <span className="text-[12px] font-medium text-muted-foreground">Rotation</span>
      <div className="grid grid-cols-3 gap-1">
        {(['X', 'Y', 'Z'] as const).map((ax, i) => (
          <label key={ax} className="grid gap-0.5 text-[10.5px] font-semibold text-subtle-foreground">
            {ax}
            <NumberInput size="sm" unit="°" value={value[i]!} min={-360} max={360} step={15} disabled={disabled} onCommit={(v) => onChange(value.map((x, j) => (j === i ? v : x)) as V3)} aria-label={`Rotation ${ax}`} />
          </label>
        ))}
      </div>
    </div>
  )
}

function MaterialSelect({ value, onChange, coating, disabled, label = 'Material' }: { value?: string; onChange: (v: string | undefined) => void; coating?: boolean; disabled?: boolean; label?: string }) {
  const materials = useStudio((s) => s.materials)
  return (
    <ParamRow label={label}>
      <NativeSelect value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} disabled={disabled} className="h-8 text-[12.5px]">
        <option value="">{coating ? 'None' : 'Default for this type'}</option>
        {materials.filter((m) => (coating ? m.category === 'coating' : m.category !== 'coating') && (m.status === 'active' || m.id === value)).map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
            {m.status === 'archived' ? ' (archived)' : ''}
          </option>
        ))}
      </NativeSelect>
    </ParamRow>
  )
}

function ColourField({ value, onChange, disabled }: { value?: string; onChange: (v: string | undefined) => void; disabled?: boolean }) {
  return (
    <ParamRow label="Display colour">
      <div className="flex items-center gap-1.5">
        <input type="color" value={value ?? '#8a8f96'} onChange={(e) => onChange(e.target.value)} disabled={disabled} className="h-8 w-12 cursor-pointer rounded border border-input bg-background p-0.5" aria-label="Display colour" />
        {value ? (
          <Button variant="ghost" size="xs" onClick={() => onChange(undefined)} disabled={disabled}>
            <X /> Use material
          </Button>
        ) : (
          <span className="text-[11.5px] text-muted-foreground">From material</span>
        )}
      </div>
    </ParamRow>
  )
}

const NO_LAYERS: DesignModel['layers'] = []
function LayerSelect({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const layers = useEditor((s) => s.model?.layers) ?? NO_LAYERS
  return (
    <ParamRow label="Layer">
      <NativeSelect value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className="h-8 text-[12.5px]">
        {layers.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </NativeSelect>
    </ParamRow>
  )
}

function IssueList({ id }: { id: string }) {
  const issues = useValidation().filter((i) => i.targets.includes(id))
  if (!issues.length) return null
  return (
    <Block title="Checks">
      <ul className="grid gap-1.5">
        {issues.map((i) => (
          <li key={i.id} className={cn('rounded-md px-2 py-1.5 text-[12px] leading-snug', i.severity === 'error' ? 'bg-danger-soft text-danger' : i.severity === 'warning' ? 'bg-warning-soft text-warning' : 'bg-info-soft text-info')}>
            {i.message}
          </li>
        ))}
      </ul>
    </Block>
  )
}

function MetadataEditor({ value, onChange, disabled }: { value: Record<string, string>; onChange: (v: Record<string, string>) => void; disabled?: boolean }) {
  const [k, setK] = React.useState('')
  const [v, setV] = React.useState('')
  return (
    <div className="grid gap-1.5">
      {Object.entries(value).map(([key, val]) => (
        <div key={key} className="flex items-center gap-1.5 text-[12px]">
          <span className="w-24 shrink-0 truncate font-semibold" title={key}>{key}</span>
          <span className="min-w-0 flex-1 truncate text-muted-foreground" title={val}>{val}</span>
          <Button variant="ghost" size="icon-xs" disabled={disabled} aria-label={`Remove ${key}`} onClick={() => { const next = { ...value }; delete next[key]; onChange(next) }}>
            <X />
          </Button>
        </div>
      ))}
      <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (!k.trim()) return; onChange({ ...value, [k.trim()]: v.trim() }); setK(''); setV('') }}>
        <Input value={k} onChange={(e) => setK(e.target.value)} placeholder="Key" className="h-7 text-[12px]" disabled={disabled} aria-label="Metadata key" />
        <Input value={v} onChange={(e) => setV(e.target.value)} placeholder="Value" className="h-7 text-[12px]" disabled={disabled} aria-label="Metadata value" />
        <Button size="icon-xs" type="submit" variant="outline" disabled={disabled || !k.trim()} aria-label="Add metadata">
          <Plus />
        </Button>
      </form>
    </div>
  )
}

/* -------------------------------------------------------------- Element */
function ElementProperties({ el }: { el: Element }) {
  const readOnly = useEditor((s) => !!s.readOnly)
  const commit = useEditor((s) => s.commit)
  const presets = useStudio((s) => s.components)
  const units = useUnits()
  const [name, setName] = React.useState(el.name)
  React.useEffect(() => setName(el.name), [el.id, el.name])
  const disabled = readOnly || el.locked
  const update = (patch: Partial<Element> | ((e: Element) => Element)) => commit((m) => ({ ...m, elements: m.elements.map((x) => (x.id === el.id ? (typeof patch === 'function' ? patch(x) : ({ ...x, ...patch } as Element)) : x)) }))
  const fields = ELEMENT_FIELDS[el.kind]
  const group = useEditor((s) => s.model?.groups.find((g) => g.id === el.groupId))
  return (
    <>
      <Block>
        <ParamRow label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== el.name && update({ name: name.trim() })} disabled={readOnly} className="h-8 text-[13px]" />
        </ParamRow>
        <div className="flex flex-wrap gap-1.5">
          <Badge size="sm">{CATEGORY_LABELS[el.category]}</Badge>
          <Badge size="sm" tone="muted">{el.kind}</Badge>
          {group && <Badge size="sm" tone="info">{group.name}</Badge>}
          {el.locked && <Badge size="sm" tone="warning">Locked</Badge>}
        </div>
        <LayerSelect value={el.layerId} onChange={(v) => update({ layerId: v })} disabled={readOnly} />
      </Block>
      <Block title="Geometry">
        {'start' in el && 'end' in el && (
          <>
            <Vec label="Start" value={el.start} onChange={(v) => update({ start: v } as Partial<Element>)} disabled={disabled} />
            <Vec label="End" value={el.end} onChange={(v) => update({ end: v } as Partial<Element>)} disabled={disabled} />
            <ParamRow label="Length">
              <NumberInput size="sm" unit={units} value={dist(el.start, el.end)} min={1} max={1e7} disabled={disabled} onCommit={(l) => update((x) => ('start' in x && 'end' in x ? ({ ...x, end: add(x.start, norm(sub(x.end, x.start)).map((c) => c * l) as V3) } as Element) : x))} />
            </ParamRow>
          </>
        )}
        {el.kind === 'assembly' && el.host && <p className="text-[12px] leading-snug text-muted-foreground">Placed on the {el.host.wall} wall; position and rotation follow the wall. Choose “Own position” under Placement to move it freely.</p>}
        {'position' in el && <Vec label="Position" value={el.position} onChange={(v) => update({ position: v } as Partial<Element>)} disabled={disabled || (el.kind === 'assembly' && !!el.host)} />}
        {'rotation' in el && <Rot value={el.rotation} onChange={(v) => update({ rotation: v } as Partial<Element>)} disabled={disabled || (el.kind === 'assembly' && !!el.host)} />}
        {el.kind === 'opening' && (
          <>
            <ParamRow label="Type">
              <NativeSelect value={el.type} onChange={(e) => update({ type: e.target.value as typeof el.type, category: e.target.value as typeof el.type } as Partial<Element>)} disabled={disabled} className="h-8 text-[12.5px]">
                {(['door', 'shutter', 'window', 'vent', 'louver'] as const).map((t) => (
                  <option key={t} value={t}>
                    {CATEGORY_LABELS[t].replace(/s$/, '')}
                  </option>
                ))}
              </NativeSelect>
            </ParamRow>
            <ParamRow label="Wall">
              <NativeSelect value={el.wall} onChange={(e) => update({ wall: e.target.value as typeof el.wall } as Partial<Element>)} disabled={disabled} className="h-8 text-[12.5px]">
                <option value="front">Front</option>
                <option value="rear">Rear</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </NativeSelect>
            </ParamRow>
          </>
        )}
        {fields.map((f) => (
          <ParamRow key={f.key} label={f.label}>
            <NumberInput size="sm" unit={f.unit === 'mm' ? units : (f.unit ?? '')} value={Number(getPath(el, f.key) ?? 0)} min={f.min} max={f.max} step={f.step} integer={f.unit === ''} disabled={disabled} onCommit={(v) => update((x) => setPath(x, f.key, v))} />
          </ParamRow>
        ))}
        {(el.kind === 'member' || el.kind === 'arc') && <ProfileField label="Section" value={el.profile} presets={presets} category="beam" onChange={(p) => update({ profile: p } as Partial<Element>)} disabled={disabled} />}
        {(el.kind === 'stair' || el.kind === 'walkway') && (
          <label className="flex items-center justify-between text-[12.5px] font-medium text-muted-foreground">
            Handrails
            <Switch checked={el.handrails} onCheckedChange={(v) => update({ handrails: v } as Partial<Element>)} disabled={disabled} />
          </label>
        )}
        {el.kind === 'platform' && (
          <div className="grid gap-1">
            <span className="text-[12px] font-medium text-muted-foreground">Handrails on sides</span>
            <div className="flex gap-1">
              {(['n', 's', 'e', 'w'] as const).map((side) => (
                <button key={side} type="button" disabled={disabled} aria-pressed={el.handrailSides.includes(side)} onClick={() => update({ handrailSides: el.handrailSides.includes(side) ? el.handrailSides.filter((x) => x !== side) : [...el.handrailSides, side] } as Partial<Element>)} className={cn('h-7 flex-1 rounded border text-[12px] font-semibold uppercase', el.handrailSides.includes(side) ? 'border-primary bg-primary-soft text-primary-soft-foreground' : 'border-border text-muted-foreground')}>
                  {side === 'n' ? '+Y' : side === 's' ? '−Y' : side === 'e' ? '+X' : '−X'}
                </button>
              ))}
            </div>
          </div>
        )}
      </Block>
      {el.kind === 'assembly' && <AssemblyBlocks el={el} disabled={disabled} />}
      <Block title="Appearance">
        <MaterialSelect value={el.materialId} onChange={(v) => update({ materialId: v })} disabled={readOnly} />
        <MaterialSelect label="Finish" coating value={el.finishId} onChange={(v) => update({ finishId: v })} disabled={readOnly} />
        <ColourField value={el.colour} onChange={(v) => update({ colour: v })} disabled={readOnly} />
        <label className="flex items-center justify-between text-[12.5px] font-medium text-muted-foreground">
          Visible
          <Switch checked={el.visible} onCheckedChange={(v) => update({ visible: v })} disabled={readOnly} />
        </label>
        <label className="flex items-center justify-between text-[12.5px] font-medium text-muted-foreground">
          Locked
          <Switch checked={el.locked} onCheckedChange={(v) => update({ locked: v })} disabled={readOnly} />
        </label>
      </Block>
      <Block title="Metadata">
        <MetadataEditor value={el.metadata} onChange={(v) => update({ metadata: v })} disabled={readOnly} />
      </Block>
      <IssueList id={el.id} />
      <Block>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="outline" size="sm" disabled={readOnly} onClick={() => useEditor.getState().duplicate()}>
            <Copy /> Duplicate
          </Button>
          {el.groupId && (
            <Button variant="outline" size="sm" disabled={readOnly} onClick={() => useEditor.getState().ungroup()}>
              <Ungroup /> Ungroup
            </Button>
          )}
          <Button variant="danger-outline" size="sm" disabled={disabled} onClick={() => useEditor.getState().deleteSelection()}>
            <Trash2 /> Delete
          </Button>
        </div>
      </Block>
    </>
  )
}

/* ---------------------------------------------------------- Assembly */
function AssemblyBlocks({ el, disabled }: { el: AssemblyElement; disabled: boolean }) {
  const commit = useEditor((s) => s.commit)
  const hasStructure = useEditor((s) => !!s.model?.structure)
  const readOnly = useEditor((s) => !!s.readOnly)
  const units = useUnits()
  const fam = getFamily(el.family)
  const update = (fn: (x: AssemblyElement) => AssemblyElement) => commit((m) => ({ ...m, elements: m.elements.map((x) => (x.id === el.id && x.kind === 'assembly' ? fn(x) : x)) }))
  const explode = () => {
    const model = useEditor.getState().model
    if (!model) return
    const r = explodeAssembly(model, generateCached(model), el.id, (kind) => uid(kind === 'group' ? 'grp' : 'el'))
    if (!r) return toast.info('Nothing to explode: this assembly generates no parts with its current parameters')
    commit(() => r.model)
    useEditor.getState().select(r.ids)
    toast.success(`${el.name} exploded into ${r.ids.length} free elements`, { description: 'They are grouped and no longer follow the family parameters. Undo brings the assembly back.' })
  }
  if (!fam)
    return (
      <Block title="Parameters">
        <p className="text-[12px] leading-snug text-danger">The “{el.family}” family is not available in this version of the Studio. The element is kept unchanged.</p>
      </Block>
    )
  return (
    <>
      <Block title={`${fam.label} parameters`}>
        <FamilyFields family={fam} params={el.params} onChange={(k, v) => update((x) => ({ ...x, params: { ...x.params, [k]: v } }))} disabled={disabled} lengthUnit={units} />
        <p className="text-[11.5px] leading-snug text-muted-foreground">Family v{el.familyVersion}{el.familyVersion < fam.version ? ` (upgraded to v${fam.version} when generated)` : ''}. Indicative sizes, not a structural design.</p>
      </Block>
      {(fam.hostable || el.host) && (
        <Block title="Placement">
          <ParamRow label="Attached to">
            <NativeSelect value={el.host?.wall ?? ''} disabled={disabled || (!hasStructure && !el.host)} className="h-8 text-[12.5px]" onChange={(e) => update((x) => ({ ...x, host: e.target.value ? { wall: e.target.value as WallSide, offset: x.host?.offset ?? 3000, elevation: x.host?.elevation ?? 0 } : undefined }))}>
              <option value="">Own position</option>
              <option value="front">Front wall</option>
              <option value="rear">Rear wall</option>
              <option value="left">Left wall</option>
              <option value="right">Right wall</option>
            </NativeSelect>
          </ParamRow>
          {el.host && (
            <>
              <ParamRow label="Centre along wall">
                <NumberInput size="sm" unit={units} value={el.host.offset} min={0} max={300000} disabled={disabled} onCommit={(v) => update((x) => (x.host ? { ...x, host: { ...x.host, offset: v } } : x))} />
              </ParamRow>
              <ParamRow label="Elevation">
                <NumberInput size="sm" unit={units} value={el.host.elevation} min={0} max={60000} disabled={disabled} onCommit={(v) => update((x) => (x.host ? { ...x, host: { ...x.host, elevation: v } } : x))} />
              </ParamRow>
            </>
          )}
          {!hasStructure && !el.host && <p className="text-[11.5px] text-muted-foreground">Wall placement needs a parametric shed in the design.</p>}
        </Block>
      )}
      {fam.notes.length > 0 && (
        <Block title="Not modelled">
          <ul className="grid list-disc gap-1 pl-4 text-[11.5px] leading-snug text-muted-foreground">
            {fam.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Block>
      )}
      <Block>
        <Button variant="outline" size="sm" disabled={readOnly || el.locked} onClick={explode} className="justify-self-start">
          <Boxes /> Explode into free elements
        </Button>
        <p className="text-[11.5px] leading-snug text-muted-foreground">Replaces the assembly with its members as free, editable elements. They stop following these parameters.</p>
      </Block>
    </>
  )
}

/* -------------------------------------------------------------- Part */
function PartProperties({ part }: { part: Part }) {
  const readOnly = useEditor((s) => !!s.readOnly)
  const commit = useEditor((s) => s.commit)
  const override = useEditor((s) => s.model?.overrides[part.id])
  const presets = useStudio((s) => s.components)
  const units = useUnits()
  const setOverride = (patch: Record<string, unknown>) => commit((m) => ({ ...m, overrides: { ...m.overrides, [part.id]: { ...m.overrides[part.id], ...patch } } }))
  const shape = part.shape
  const detach = () => {
    const id = uid('el')
    const detached: Element = { ...elementFromPart(part, id, `${part.label} (detached)`), visible: true, layerId: LAYER.custom, metadata: { detachedFrom: part.id } }
    commit((m) => ({ ...m, elements: [...m.elements, detached], overrides: { ...m.overrides, [part.id]: { ...m.overrides[part.id], detached: true } } }))
    useEditor.getState().select([id])
    toast.success('Member detached', { description: 'It no longer follows the parameters. Delete the copy and clear the override to re-attach.' })
  }
  return (
    <>
      <Block>
        <div className="flex flex-wrap gap-1.5">
          <Badge size="sm">{CATEGORY_LABELS[part.category]}</Badge>
          <Badge size="sm" tone="info">Generated</Badge>
          {override && Object.keys(override).length > 0 && <Badge size="sm" tone="warning">Overridden</Badge>}
        </div>
        <p className="font-mono text-[11px] text-subtle-foreground">{part.id}</p>
        <p className="text-[12px] leading-relaxed text-muted-foreground">Follows the structure parameters{part.driven?.length ? ` (${part.driven.join(', ')})` : ''}. Change them in the Structure panel, or detach this member to edit it freely.</p>
      </Block>
      <Block title="Geometry">
        {shape.type === 'member' && (
          <>
            <ParamRow label="Section"><span className="pt-2 text-[12.5px] font-semibold">{profileLabel(shape.profile)}</span></ParamRow>
            <ParamRow label="Length"><span className="pt-2 text-[12.5px] font-semibold tabular-nums">{formatLength(dist(shape.start, shape.end), units)}</span></ParamRow>
            <ParamRow label="Start"><span className="pt-2 text-[11.5px] tabular-nums text-muted-foreground">{shape.start.map((v) => Math.round(v)).join(', ')}</span></ParamRow>
            <ParamRow label="End"><span className="pt-2 text-[11.5px] tabular-nums text-muted-foreground">{shape.end.map((v) => Math.round(v)).join(', ')}</span></ParamRow>
            <ProfileField label="Section override" value={override?.profile ?? shape.profile} presets={presets} category={part.category === 'purlin' || part.category === 'girt' || part.category === 'bracing' || part.category === 'rafter' || part.category === 'column' ? part.category : 'beam'} onChange={(p) => setOverride({ profile: p })} disabled={readOnly} />
          </>
        )}
        {shape.type === 'box' && <ParamRow label="Size"><span className="pt-2 text-[12px] tabular-nums">{shape.size.map((v) => Math.round(v)).join(' × ')} mm</span></ParamRow>}
        {shape.type === 'cylinder' && <ParamRow label="Size"><span className="pt-2 text-[12px] tabular-nums">Ø{Math.round(shape.radius * 2)} × {Math.round(dist(shape.start, shape.end))} mm</span></ParamRow>}
        {Object.entries(part.meta).filter(([k]) => k !== 'length').map(([k, v]) => (
          <ParamRow key={k} label={k[0]!.toUpperCase() + k.slice(1)}><span className="pt-2 text-[12px]">{String(v)}</span></ParamRow>
        ))}
      </Block>
      <Block title="Overrides">
        <MaterialSelect value={override?.materialId} onChange={(v) => setOverride({ materialId: v })} disabled={readOnly} />
        <MaterialSelect label="Finish" coating value={override?.finishId} onChange={(v) => setOverride({ finishId: v })} disabled={readOnly} />
        <ColourField value={override?.colour} onChange={(v) => setOverride({ colour: v })} disabled={readOnly} />
        <LayerSelect value={override?.layerId ?? part.layerId} onChange={(v) => setOverride({ layerId: v })} disabled={readOnly} />
        <label className="flex items-center justify-between text-[12.5px] font-medium text-muted-foreground">
          Visible
          <Switch checked={!override?.hidden} onCheckedChange={(v) => setOverride({ hidden: !v })} disabled={readOnly} />
        </label>
        <label className="flex items-center justify-between text-[12.5px] font-medium text-muted-foreground">
          Locked
          <Switch checked={!!override?.locked} onCheckedChange={(v) => setOverride({ locked: v })} disabled={readOnly} />
        </label>
        <ParamRow label="Note">
          <Textarea rows={2} defaultValue={override?.note ?? ''} key={part.id} onBlur={(e) => e.target.value !== (override?.note ?? '') && setOverride({ note: e.target.value || undefined })} disabled={readOnly} className="text-[12.5px]" />
        </ParamRow>
      </Block>
      <IssueList id={part.id} />
      <Block>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="outline" size="sm" disabled={readOnly} onClick={detach}>
            <Scissors /> Detach
          </Button>
          {override && (
            <Button variant="ghost" size="sm" disabled={readOnly} onClick={() => commit((m) => { const o = { ...m.overrides }; delete o[part.id]; return { ...m, overrides: o } })}>
              <RotateCcw /> Reset overrides
            </Button>
          )}
        </div>
      </Block>
    </>
  )
}

/* ---------------------------------------------------------- Annotation */
function AnnotationProperties({ a }: { a: Annotation }) {
  const readOnly = useEditor((s) => !!s.readOnly)
  const commit = useEditor((s) => s.commit)
  const update = (patch: Partial<Annotation>) => commit((m) => ({ ...m, annotations: m.annotations.map((x) => (x.id === a.id ? ({ ...x, ...patch } as Annotation) : x)) }))
  const disabled = readOnly || a.locked
  const linked = a.type === 'dim-linear' ? [a.a, a.b].filter((x) => x.ref).length : a.type === 'dim-angular' ? [a.vertex, a.a, a.b].filter((x) => x.ref).length : 0
  return (
    <>
      <Block>
        <div className="flex flex-wrap gap-1.5">
          <Badge size="sm">{annotationName(a)}</Badge>
          <Badge size="sm" tone="muted">{VIEW_LABELS[a.view]}</Badge>
        </div>
        {(a.type === 'dim-linear' || a.type === 'dim-angular') && <p className="text-[12px] text-muted-foreground">{linked ? `${linked} point${linked === 1 ? '' : 's'} linked to model geometry — the value updates when the model changes.` : 'Free points — not linked to geometry.'}</p>}
        {a.type === 'dim-radial' && <p className="text-[12px] text-muted-foreground">Measures the radius of the linked element.</p>}
      </Block>
      <Block title="Content">
        {(a.type === 'text' || a.type === 'leader' || a.type === 'callout') && (
          <ParamRow label="Text">
            <Textarea rows={2} key={a.id} defaultValue={a.text} onBlur={(e) => e.target.value !== a.text && update({ text: e.target.value })} disabled={disabled} className="text-[12.5px]" />
          </ParamRow>
        )}
        {a.type === 'callout' && (
          <ParamRow label="Label">
            <Input key={a.id} defaultValue={a.label} onBlur={(e) => e.target.value && update({ label: e.target.value })} disabled={disabled} className="h-8 text-[13px]" />
          </ParamRow>
        )}
        {a.type === 'text' && (
          <>
            <ParamRow label="Height (paper)">
              <NumberInput size="sm" unit="mm" value={a.size} min={1} max={20} step={0.5} onCommit={(v) => update({ size: v })} disabled={disabled} />
            </ParamRow>
            <ParamRow label="Rotation">
              <NumberInput size="sm" unit="°" value={a.rotation} min={-180} max={180} step={15} onCommit={(v) => update({ rotation: v })} disabled={disabled} />
            </ParamRow>
          </>
        )}
        {a.type === 'dim-linear' && (
          <>
            <Segmented size="sm" ariaLabel="Orientation" value={a.orient} onValueChange={(v) => update({ orient: v })} options={[{ value: 'h', label: 'Horizontal' }, { value: 'v', label: 'Vertical' }, { value: 'aligned', label: 'Aligned' }]} className="w-full [&>*]:flex-1" />
            <ParamRow label="Offset">
              <NumberInput size="sm" value={a.offset} min={-1e6} max={1e6} onCommit={(v) => update({ offset: v })} disabled={disabled} />
            </ParamRow>
          </>
        )}
        {a.type === 'dim-radial' && <Segmented size="sm" ariaLabel="Mode" value={a.mode} onValueChange={(v) => update({ mode: v })} options={[{ value: 'radius', label: 'Radius' }, { value: 'diameter', label: 'Diameter' }]} />}
        <LayerSelect value={a.layerId} onChange={(v) => update({ layerId: v })} disabled={readOnly} />
        <label className="flex items-center justify-between text-[12.5px] font-medium text-muted-foreground">
          Locked
          <Switch checked={a.locked} onCheckedChange={(v) => update({ locked: v })} disabled={readOnly} />
        </label>
      </Block>
      <IssueList id={a.id} />
      <Block>
        <Button variant="danger-outline" size="sm" disabled={disabled} onClick={() => useEditor.getState().deleteSelection()}>
          <Trash2 /> Delete
        </Button>
      </Block>
    </>
  )
}

/* -------------------------------------------------------------- Multi */
function MultiProperties() {
  const readOnly = useEditor((s) => !!s.readOnly)
  const commit = useEditor((s) => s.commit)
  const view = useEditor((s) => s.view)
  const model = useEditor((s) => s.model)!
  const { elements, parts, annotations } = useSelectionInfo()
  const elIds = new Set(elements.map((e) => e.id))
  const partIds = new Set(parts.map((p) => p.id))
  const setAll = (elPatch: Partial<Element>, overridePatch: Record<string, unknown>) =>
    commit((m) => ({
      ...m,
      elements: m.elements.map((e) => (elIds.has(e.id) ? ({ ...e, ...elPatch } as Element) : e)),
      overrides: partIds.size ? { ...m.overrides, ...Object.fromEntries([...partIds].map((id) => [id, { ...m.overrides[id], ...overridePatch }])) } : m.overrides,
    }))
  const align = (mode: 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom') => {
    if (view === '3d') return toast.info('Align works in a 2D view')
    const movable = elements.filter((e) => !e.locked)
    if (movable.length < 2) return toast.info('Select two or more free elements to align')
    const pk = projectionOf(view, model)
    const gen = generateCached(model)
    const boxes = new Map<string, Box2>()
    for (const e of movable) {
      const corners = gen.parts.filter((p) => p.elementId === e.id).flatMap((p) => shapeCorners(p.shape))
      if (corners.length) boxes.set(e.id, bbox2(corners.map((c) => proj(pk, c))))
    }
    const all = [...boxes.values()]
    const target = mode === 'left' ? Math.min(...all.map((b) => b[0])) : mode === 'right' ? Math.max(...all.map((b) => b[2])) : mode === 'bottom' ? Math.min(...all.map((b) => b[1])) : mode === 'top' ? Math.max(...all.map((b) => b[3])) : mode === 'hcenter' ? (Math.min(...all.map((b) => b[0])) + Math.max(...all.map((b) => b[2]))) / 2 : (Math.min(...all.map((b) => b[1])) + Math.max(...all.map((b) => b[3]))) / 2
    const b = BASIS[pk]
    commit((m) => ({
      ...m,
      elements: m.elements.map((e) => {
        const box = boxes.get(e.id)
        if (!box) return e
        const cur = mode === 'left' ? box[0] : mode === 'right' ? box[2] : mode === 'bottom' ? box[1] : mode === 'top' ? box[3] : mode === 'hcenter' ? (box[0] + box[2]) / 2 : (box[1] + box[3]) / 2
        const d = target - cur
        const horizontal = mode === 'left' || mode === 'right' || mode === 'hcenter'
        return translateElement(e, horizontal ? (b.r.map((x) => x * d) as V3) : (b.up.map((x) => x * d) as V3))
      }),
    }))
  }
  return (
    <>
      <Block>
        <p className="text-[12.5px] text-muted-foreground">
          {elements.length} element{elements.length === 1 ? '' : 's'} · {parts.length} generated · {annotations.length} annotation{annotations.length === 1 ? '' : 's'}
        </p>
      </Block>
      {(elements.length > 0 || parts.length > 0) && (
        <Block title="Appearance">
          <MaterialSelect value={undefined} onChange={(v) => v && setAll({ materialId: v }, { materialId: v })} disabled={readOnly} />
          <LayerSelect value="" onChange={(v) => setAll({ layerId: v }, { layerId: v })} disabled={readOnly} />
          <div className="flex flex-wrap gap-1.5">
            <Button size="xs" variant="outline" disabled={readOnly} onClick={() => setAll({ visible: false }, { hidden: true })}><EyeOff /> Hide</Button>
            <Button size="xs" variant="outline" disabled={readOnly} onClick={() => setAll({ visible: true }, { hidden: false })}><Eye /> Show</Button>
            <Button size="xs" variant="outline" disabled={readOnly} onClick={() => setAll({ locked: true }, { locked: true })}><Lock /> Lock</Button>
            <Button size="xs" variant="outline" disabled={readOnly} onClick={() => setAll({ locked: false }, { locked: false })}><LockOpen /> Unlock</Button>
          </div>
        </Block>
      )}
      {elements.length > 1 && (
        <Block title={`Align in ${view === '3d' ? 'a 2D view' : VIEW_LABELS[view]}`}>
          <div className="grid grid-cols-6 gap-1">
            {([['left', AlignStartVertical, 'Align left'], ['hcenter', AlignCenterVertical, 'Align centres horizontally'], ['right', AlignEndVertical, 'Align right'], ['top', AlignStartHorizontal, 'Align top'], ['vcenter', AlignCenterHorizontal, 'Align centres vertically'], ['bottom', AlignEndHorizontal, 'Align bottom']] as const).map(([mode, Icon, label]) => (
              <Tooltip key={mode} content={label}>
                <Button variant="outline" size="icon-sm" disabled={readOnly || view === '3d'} onClick={() => align(mode)} aria-label={label}>
                  <Icon />
                </Button>
              </Tooltip>
            ))}
          </div>
        </Block>
      )}
      <Block>
        <div className="flex flex-wrap gap-1.5">
          {elements.length > 1 && <Button variant="outline" size="sm" disabled={readOnly} onClick={() => toast[useEditor.getState().group() ? 'success' : 'info']('Grouped')}><Group /> Group</Button>}
          {elements.some((e) => e.groupId) && <Button variant="outline" size="sm" disabled={readOnly} onClick={() => useEditor.getState().ungroup()}><Ungroup /> Ungroup</Button>}
          {elements.length > 0 && <Button variant="outline" size="sm" disabled={readOnly} onClick={() => useEditor.getState().duplicate()}><Copy /> Duplicate</Button>}
          <Button variant="danger-outline" size="sm" disabled={readOnly} onClick={() => { const r = useEditor.getState().deleteSelection(); if (r.hidden) toast.info(`${r.hidden} generated members hidden (they cannot be deleted)`) }}><Trash2 /> Delete</Button>
        </div>
      </Block>
    </>
  )
}

/* -------------------------------------------------------------- Model */
function ModelProperties({ model }: { model: DesignModel }) {
  const readOnly = useEditor((s) => !!s.readOnly)
  const commit = useEditor((s) => s.commit)
  const gen = useGenerated()
  const materials = useStudio((s) => s.materials)
  const units = model.units.display
  const patch = <K extends keyof DesignModel>(k: K, v: Partial<DesignModel[K]>) => commit((m) => ({ ...m, [k]: { ...(m[k] as object), ...v } }))
  const sched = React.useMemo(() => (gen ? componentSchedule(gen, new Map(materials.map((m) => [m.id, { name: m.name, density: m.engineering.density, thickness: m.engineering.thickness }]))) : null), [gen, materials])
  const bay = model.structure ? model.structure.length / model.structure.bays : 0
  const extent = gen ? boundsOf([gen.bounds.min, gen.bounds.max]) : null
  return (
    <>
      <Block title="Drawing setup">
        <ParamRow label="Units">
          <Segmented size="sm" ariaLabel="Display units" value={units} onValueChange={(v) => patch('units', { display: v })} options={DISPLAY_UNITS.map((u) => ({ value: u.value, label: u.short }))} />
        </ParamRow>
        <ParamRow label="Drawing scale">
          <NativeSelect value={model.setup.scale} onChange={(e) => patch('setup', { scale: Number(e.target.value) })} disabled={readOnly} className="h-8 text-[12.5px]">
            {STANDARD_SCALES.filter((s) => s >= 10).map((s) => (
              <option key={s} value={s}>
                {scaleLabel(s)}
              </option>
            ))}
          </NativeSelect>
        </ParamRow>
        <ParamRow label="Work plane (Z)" hint="Elevation used by drawing tools in plan views">
          <NumberInput size="sm" unit={units} value={model.setup.workElevation} min={-10000} max={100000} disabled={readOnly} onCommit={(v) => patch('setup', { workElevation: v })} />
        </ParamRow>
        <label className="flex items-center justify-between text-[12.5px] font-medium text-muted-foreground">
          Automatic dimensions
          <Switch checked={model.views.autoDims} onCheckedChange={(v) => patch('views', { autoDims: v })} disabled={readOnly} />
        </label>
      </Block>
      <Block title="Views">
        <ParamRow label="Floor plan cut height">
          <NumberInput size="sm" unit={units} value={model.views.floorCut} min={1} max={100000} disabled={readOnly} onCommit={(v) => patch('views', { floorCut: v })} />
        </ParamRow>
        <ParamRow label="Section A-A at Y">
          <NumberInput size="sm" unit={units} value={model.views.sectionY} min={-100000} max={1000000} disabled={readOnly} onCommit={(v) => patch('views', { sectionY: v })} />
        </ParamRow>
        {bay > 0 && (
          <div className="flex flex-wrap gap-1">
            {Array.from({ length: Math.min(6, model.structure!.bays) }, (_, i) => (
              <Button key={i} size="xs" variant="ghost" disabled={readOnly} onClick={() => patch('views', { sectionY: Math.round(bay * (i + 0.5)) })}>
                Bay {i + 1}
              </Button>
            ))}
          </div>
        )}
        <ParamRow label="Detail of">
          <NativeSelect value={model.views.detail.parent} onChange={(e) => patch('views', { detail: { ...model.views.detail, parent: e.target.value as DesignModel['views']['detail']['parent'] } })} disabled={readOnly} className="h-8 text-[12.5px]">
            {VIEW_KEYS.filter((v) => v !== 'detail').map((v) => (
              <option key={v} value={v}>
                {VIEW_LABELS[v]}
              </option>
            ))}
          </NativeSelect>
        </ParamRow>
        <div className="grid grid-cols-2 gap-1">
          {(['Centre u', 'Centre v', 'Width', 'Height'] as const).map((label, i) => (
            <label key={label} className="grid gap-0.5 text-[10.5px] font-semibold text-subtle-foreground">
              {label}
              <NumberInput size="sm" unit={units} value={i < 2 ? model.views.detail.center[i]! : model.views.detail.size[i - 2]!} min={i < 2 ? -1e7 : 100} max={1e7} disabled={readOnly} onCommit={(v) => patch('views', { detail: { ...model.views.detail, center: i < 2 ? (model.views.detail.center.map((c, j) => (j === i ? v : c)) as [number, number]) : model.views.detail.center, size: i >= 2 ? (model.views.detail.size.map((c, j) => (j === i - 2 ? v : c)) as [number, number]) : model.views.detail.size } })} />
            </label>
          ))}
        </div>
      </Block>
      <Block title="Boundary">
        <label className="flex items-center justify-between text-[12.5px] font-medium text-muted-foreground">
          Show plot boundary
          <Switch checked={model.setup.boundary.enabled} onCheckedChange={(v) => patch('setup', { boundary: { ...model.setup.boundary, enabled: v } })} disabled={readOnly} />
        </label>
        {model.setup.boundary.enabled && (
          <div className="grid grid-cols-2 gap-1">
            {(['Min X', 'Min Y', 'Max X', 'Max Y'] as const).map((label, i) => (
              <label key={label} className="grid gap-0.5 text-[10.5px] font-semibold text-subtle-foreground">
                {label}
                <NumberInput size="sm" unit={units} value={i < 2 ? model.setup.boundary.min[i]! : model.setup.boundary.max[i - 2]!} min={-1e7} max={1e7} disabled={readOnly} onCommit={(v) => patch('setup', { boundary: { ...model.setup.boundary, min: i < 2 ? (model.setup.boundary.min.map((c, j) => (j === i ? v : c)) as [number, number]) : model.setup.boundary.min, max: i >= 2 ? (model.setup.boundary.max.map((c, j) => (j === i - 2 ? v : c)) as [number, number]) : model.setup.boundary.max } })} />
              </label>
            ))}
          </div>
        )}
      </Block>
      {gen && (
        <Block title="Summary">
          <dl className="grid gap-1 text-[12.5px]">
            {gen.key && (
              <>
                <Row label="Eave / ridge" value={`${formatLength(gen.key.eave, units)} / ${formatLength(gen.key.ridge, units)}`} />
                <Row label="Bay spacing" value={formatLength(gen.key.bay, units)} />
                <Row label="Frames" value={gen.key.frames} />
                <Row label="Purlins per slope" value={gen.key.purlinsPerSlope} />
              </>
            )}
            {extent && <Row label="Overall extents" value={`${formatLength(extent.max[0] - extent.min[0], 'm')} × ${formatLength(extent.max[1] - extent.min[1], 'm')} × ${formatLength(extent.max[2] - Math.max(0, extent.min[2]), 'm')}`} />}
            <Row label="Parts" value={gen.parts.filter((p) => !p.hidden).length.toLocaleString('en-IN')} />
            {sched && <Row label="Approx. weight" value={`${formatWeight(sched.totals.weight)}${sched.totals.weightComplete ? '' : ' (partial)'}`} />}
          </dl>
          <p className="text-[11px] leading-snug text-muted-foreground">Weights are nominal geometry × material density. They are not a fabrication take-off.</p>
        </Block>
      )}
    </>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
