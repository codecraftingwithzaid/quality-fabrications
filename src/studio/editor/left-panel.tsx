import * as React from 'react'
import { toast } from 'sonner'
import type { LucideIcon } from 'lucide-react'
import { ChevronDown, ChevronRight, Circle, Eye, EyeOff, Lock, LockOpen, Minus, MousePointer2, Move, Pentagon, Plus, RotateCw, Ruler, Scale3d, Spline, Square, Trash2, Type, RulerDimensionLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Segmented, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Input, NativeSelect } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, Tooltip } from '@/components/ui/menu'
import { cn, uid } from '@/lib/utils'
import { NumberInput, ParamRow } from '../components/fields'
import { ParameterForm } from '../components/library-ui'
import { useTemplateLibrary } from '../library'
import { FAMILY_LIST } from '../model/families'
import { newAssembly } from '../model/families/assembly'
import { applyParameter, parameterValues } from '../templates'
import { ProfileEditor, ProfileField } from '../components/profile-field'
import { applyPresetToStructure, elementFromPreset, PRESET_GROUPS, PRESET_LABELS, PRESET_USE } from '../model/components'
import { defaultStructure } from '../model/defaults'
import { CATEGORY_LABELS } from '../model/generate'
import { profileLabel } from '../model/profiles'
import type { DesignModel, StructureParams, V3, WallSide } from '../model/types'
import { DRAW_TOOLS, useEditor, type DimMode, type NoteMode, type Tool } from '../store/editor-store'
import { useStudio } from '../store/studio-store'
import type { ComponentPreset } from '../types'
import { generateCached, useGenerated, useSelectionInfo } from './state'

/* ---------------------------------------------------------------- Tools */
const TOOLS: { tool: Tool; label: string; key: string; icon: LucideIcon; group: number }[] = [
  { tool: 'select', label: 'Select', key: 'V', icon: MousePointer2, group: 0 },
  { tool: 'move', label: 'Move', key: 'M', icon: Move, group: 0 },
  { tool: 'rotate', label: 'Rotate', key: 'R', icon: RotateCw, group: 0 },
  { tool: 'scale', label: 'Scale', key: 'S', icon: Scale3d, group: 0 },
  { tool: 'line', label: 'Draw line (member)', key: 'L', icon: Minus, group: 1 },
  { tool: 'rect', label: 'Draw rectangle (block)', key: 'B', icon: Square, group: 1 },
  { tool: 'polygon', label: 'Draw polygon (solid)', key: 'P', icon: Pentagon, group: 1 },
  { tool: 'circle', label: 'Draw circle (cylinder)', key: 'C', icon: Circle, group: 1 },
  { tool: 'arc', label: 'Draw arc (curved member)', key: 'A', icon: Spline, group: 1 },
  { tool: 'dimension', label: 'Dimension', key: 'D', icon: RulerDimensionLine, group: 2 },
  { tool: 'measure', label: 'Measure', key: 'Q', icon: Ruler, group: 2 },
  { tool: 'annotate', label: 'Annotation', key: 'T', icon: Type, group: 2 },
]
const DIM_MODES: { value: DimMode; label: string }[] = [
  { value: 'linear', label: 'Horizontal / vertical' },
  { value: 'aligned', label: 'Aligned' },
  { value: 'angular', label: 'Angular' },
  { value: 'radius', label: 'Radius' },
  { value: 'diameter', label: 'Diameter' },
]
const NOTE_MODES: { value: NoteMode; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'leader', label: 'Leader' },
  { value: 'callout', label: 'Callout' },
]

export function ToolRail() {
  const tool = useEditor((s) => s.tool)
  const view = useEditor((s) => s.view)
  const readOnly = useEditor((s) => s.readOnly)
  const dimMode = useEditor((s) => s.dimMode)
  const noteMode = useEditor((s) => s.noteMode)
  const setTool = useEditor((s) => s.setTool)
  const setDimMode = useEditor((s) => s.setDimMode)
  const setNoteMode = useEditor((s) => s.setNoteMode)
  return (
    <nav aria-label="Tools" className="thin-scrollbar flex w-12 shrink-0 flex-col items-center gap-0.5 overflow-y-auto border-r border-border bg-card py-2">
      {TOOLS.map((t, i) => {
        const only2d = DRAW_TOOLS.includes(t.tool) || t.tool === 'dimension' || t.tool === 'annotate'
        const disabled = (only2d && view === '3d') || (!!readOnly && !['select', 'measure'].includes(t.tool))
        const why = only2d && view === '3d' ? ' — available in 2D views' : readOnly && disabled ? ' — read-only' : ''
        const btn = (
          <button type="button" onClick={() => setTool(t.tool)} disabled={disabled} aria-pressed={tool === t.tool} aria-label={`${t.label} (${t.key})`} className={cn('relative grid size-9 place-items-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-35', tool === t.tool ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-hover hover:text-foreground')}>
            <t.icon className="size-[18px]" strokeWidth={1.75} />
            {(t.tool === 'dimension' || t.tool === 'annotate') && <ChevronDown className="absolute right-0.5 bottom-0.5 size-2.5 opacity-70" aria-hidden />}
          </button>
        )
        return (
          <React.Fragment key={t.tool}>
            {i > 0 && TOOLS[i - 1]!.group !== t.group && <span className="my-1 h-px w-6 bg-border" aria-hidden />}
            {t.tool === 'dimension' || t.tool === 'annotate' ? (
              <DropdownMenu>
                <Tooltip content={`${t.label} (${t.key})${why}`} side="right">
                  <DropdownMenuTrigger asChild disabled={disabled}>
                    {btn}
                  </DropdownMenuTrigger>
                </Tooltip>
                <DropdownMenuContent side="right" align="start" className="w-52">
                  <DropdownMenuLabel>{t.tool === 'dimension' ? 'Dimension type' : 'Annotation type'}</DropdownMenuLabel>
                  {(t.tool === 'dimension' ? DIM_MODES : NOTE_MODES).map((mo) => (
                    <DropdownMenuItem key={mo.value} onSelect={() => (t.tool === 'dimension' ? setDimMode(mo.value as DimMode) : setNoteMode(mo.value as NoteMode))}>
                      <span className={cn('size-1.5 rounded-full', (t.tool === 'dimension' ? dimMode : noteMode) === mo.value && tool === t.tool ? 'bg-primary' : 'bg-transparent')} aria-hidden />
                      {mo.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Tooltip content={`${t.label} (${t.key})${why}`} side="right">
                {btn}
              </Tooltip>
            )}
          </React.Fragment>
        )
      })}
    </nav>
  )
}

/* ---------------------------------------------------------------- Panel */
export function LeftPanel() {
  const [tab, setTab] = React.useState('structure')
  return (
    <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
      <TabsList className="mx-2 mt-2 grid shrink-0 grid-cols-5 gap-0.5">
        <TabsTrigger value="structure" className="px-1 text-[11.5px]">Structure</TabsTrigger>
        <TabsTrigger value="library" className="px-1 text-[11.5px]">Library</TabsTrigger>
        <TabsTrigger value="materials" className="px-1 text-[11.5px]">Materials</TabsTrigger>
        <TabsTrigger value="layers" className="px-1 text-[11.5px]">Layers</TabsTrigger>
        <TabsTrigger value="objects" className="px-1 text-[11.5px]">Objects</TabsTrigger>
      </TabsList>
      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto">
        <TabsContent value="structure" className="mt-0">
          <StructurePanel />
        </TabsContent>
        <TabsContent value="library" className="mt-0">
          <LibraryPanel />
        </TabsContent>
        <TabsContent value="materials" className="mt-0">
          <MaterialsPanel />
        </TabsContent>
        <TabsContent value="layers" className="mt-0">
          <LayersPanel />
        </TabsContent>
        <TabsContent value="objects" className="mt-0">
          <ObjectsPanel />
        </TabsContent>
      </div>
    </Tabs>
  )
}

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = React.useState(defaultOpen)
  return (
    <section className="border-b border-border">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[12px] font-semibold tracking-wide text-muted-foreground uppercase hover:text-foreground">
        {title}
        <ChevronDown className={cn('size-3.5 transition-transform', !open && '-rotate-90')} aria-hidden />
      </button>
      {open && <div className="grid gap-2 px-3 pb-3">{children}</div>}
    </section>
  )
}

const useCommitStructure = () => {
  const commit = useEditor((s) => s.commit)
  return (fn: (s: StructureParams) => StructureParams) => commit((m) => (m.structure ? { ...m, structure: fn(m.structure) } : m))
}

function StructurePanel() {
  const s = useEditor((st) => st.model?.structure)
  const readOnly = useEditor((st) => !!st.readOnly)
  const commit = useEditor((st) => st.commit)
  const gen = useGenerated()
  const update = useCommitStructure()
  const presets = useStudio((st) => st.components)
  const materials = useStudio((st) => st.materials)
  if (!s)
    return (
      <div>
        <TemplateParameters />
        <AssemblyList />
        <div className="grid gap-3 p-4 text-[13px] text-muted-foreground">
        <p>This design has no parametric shed. Assemblies, free geometry, components and annotations still work.</p>
        <Button size="sm" disabled={readOnly} onClick={() => commit((m) => ({ ...m, structure: defaultStructure() }))}>
          <Plus /> Add a parametric shed
        </Button>
        </div>
      </div>
    )
  const set = <K extends keyof StructureParams>(k: K, v: StructureParams[K]) => update((p) => ({ ...p, [k]: v }))
  const sub = <K extends keyof StructureParams>(k: K, patch: Partial<StructureParams[K]>) => update((p) => ({ ...p, [k]: { ...(p[k] as object), ...patch } }))
  const mm = (label: string, value: number, onCommit: (v: number) => void, min = 1, max = 300000, hint?: string) => (
    <ParamRow label={label} hint={hint}>
      <NumberInput size="sm" value={value} min={min} max={max} onCommit={onCommit} disabled={readOnly} />
    </ParamRow>
  )
  const num = (label: string, value: number, onCommit: (v: number) => void, min: number, max: number, unit: '°' | '' = '', step = 1) => (
    <ParamRow label={label}>
      <NumberInput size="sm" unit={unit} value={value} min={min} max={max} step={step} integer={unit === ''} onCommit={onCommit} disabled={readOnly} />
    </ParamRow>
  )
  const toggle = (label: string, checked: boolean, onChange: (v: boolean) => void) => (
    <label className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-muted-foreground">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} disabled={readOnly} aria-label={label} />
    </label>
  )
  const matSelect = (label: string, value: string | undefined, onChange: (v: string) => void, filter?: (c: string) => boolean, allowNone = false) => (
    <ParamRow label={label}>
      <NativeSelect value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={readOnly} className="h-8 text-[12.5px]">
        {allowNone && <option value="">None</option>}
        {materials.filter((m) => (m.status === 'active' || m.id === value) && (!filter || filter(m.category))).map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </NativeSelect>
    </ParamRow>
  )
  const k = gen?.key
  return (
    <div>
      {k && (
        <p className="border-b border-border px-3 py-2 text-[11.5px] text-muted-foreground tabular-nums">
          {k.frames} frames · bay {Math.round(k.bay)} mm · ridge {Math.round(k.ridge)} mm · {gen.parts.length} parts
        </p>
      )}
      <Section title="Dimensions">
        {mm('Length', s.length, (v) => set('length', v), 1000)}
        {mm('Width (span)', s.width, (v) => set('width', v), 1000)}
        {mm('Eave height', s.eaveHeight, (v) => set('eaveHeight', v), 1000, 40000)}
        {num('Bays', s.bays, (v) => set('bays', v), 1, 200)}
        {num('Spans', s.spans ?? 1, (v) => set('spans', v), 1, 8)}
      </Section>
      <Section title="Roof">
        <Segmented size="sm" ariaLabel="Roof type" value={s.roof.type} onValueChange={(v) => sub('roof', { type: v })} options={[{ value: 'gable', label: 'Gable' }, { value: 'mono', label: 'Mono' }, { value: 'curved', label: 'Curved' }, { value: 'flat', label: 'Flat' }]} className="w-full [&>*]:flex-1" />
        {s.roof.type === 'curved' ? mm('Rise', s.roof.rise, (v) => sub('roof', { rise: v }), 50, s.width / 2) : s.roof.type !== 'flat' && num('Pitch', s.roof.pitch, (v) => sub('roof', { pitch: v }), 0, 60, '°', 0.5)}
        {s.roof.type === 'curved' && num('Segments', s.roof.segments, (v) => sub('roof', { segments: v }), 4, 48)}
        {mm('Overhang', s.roof.overhang, (v) => sub('roof', { overhang: v }), 0, 5000)}
      </Section>
      <Section title="Frames">
        <Segmented size="sm" ariaLabel="Frame system" value={s.frame.system} onValueChange={(v) => sub('frame', { system: v })} options={[{ value: 'portal', label: 'Portal frame' }, { value: 'truss', label: 'Truss' }]} className="w-full [&>*]:flex-1" />
        <ProfileField label="Column" value={s.frame.column} presets={presets} category="column" onChange={(p) => sub('frame', { column: p })} disabled={readOnly} />
        {s.frame.system === 'portal' ? (
          <ProfileField label="Rafter" value={s.frame.rafter} presets={presets} category="rafter" onChange={(p) => sub('frame', { rafter: p })} disabled={readOnly} />
        ) : (
          <>
            <ProfileField label="Chords" value={s.frame.chord} presets={presets} category="truss" onChange={(p) => sub('frame', { chord: p })} disabled={readOnly} />
            <ProfileField label="Web members" value={s.frame.web} presets={presets} category="truss" onChange={(p) => sub('frame', { web: p })} disabled={readOnly} />
            {mm('Truss depth', s.frame.trussDepth, (v) => sub('frame', { trussDepth: v }), 100, 6000)}
            {num('Panels', s.frame.trussPanels, (v) => sub('frame', { trussPanels: v }), 2, 40)}
          </>
        )}
        {num('End wall posts', s.endWalls.posts, (v) => sub('endWalls', { posts: v }), 0, 12)}
        {s.endWalls.posts > 0 && <ProfileField label="Post" value={s.endWalls.post} presets={presets} category="column" onChange={(p) => sub('endWalls', { post: p })} disabled={readOnly} />}
      </Section>
      <Section title="Purlins & girts" defaultOpen={false}>
        {mm('Purlin spacing', s.purlins.spacing, (v) => sub('purlins', { spacing: v }), 100, 6000)}
        <ProfileField label="Purlin" value={s.purlins.profile} presets={presets} category="purlin" onChange={(p) => sub('purlins', { profile: p })} disabled={readOnly} />
        {toggle('Side wall girts', s.girts.sides, (v) => sub('girts', { sides: v }))}
        {toggle('End wall girts', s.girts.ends, (v) => sub('girts', { ends: v }))}
        {mm('Girt spacing', s.girts.spacing, (v) => sub('girts', { spacing: v }), 100, 6000)}
        <ProfileField label="Girt" value={s.girts.profile} presets={presets} category="girt" onChange={(p) => sub('girts', { profile: p })} disabled={readOnly} />
      </Section>
      <Section title="Bracing" defaultOpen={false}>
        {toggle('Roof bracing', s.bracing.roof, (v) => sub('bracing', { roof: v }))}
        {toggle('Wall bracing', s.bracing.walls, (v) => sub('bracing', { walls: v }))}
        <ParamRow label="Braced bays">
          <NativeSelect value={s.bracing.pattern} onChange={(e) => sub('bracing', { pattern: e.target.value as StructureParams['bracing']['pattern'] })} disabled={readOnly} className="h-8 text-[12.5px]">
            <option value="end-bays">End bays</option>
            <option value="alternate">Alternate bays</option>
            <option value="all">All bays</option>
          </NativeSelect>
        </ParamRow>
        <ProfileField label="Bracing" value={s.bracing.profile} presets={presets} category="bracing" onChange={(p) => sub('bracing', { profile: p })} disabled={readOnly} />
      </Section>
      <Section title="Cladding & drainage" defaultOpen={false}>
        {toggle('Roof sheets', s.cladding.roof, (v) => sub('cladding', { roof: v }))}
        <Segmented size="sm" ariaLabel="Wall cladding" value={s.cladding.walls} onValueChange={(v) => sub('cladding', { walls: v })} options={[{ value: 'full', label: 'Full walls' }, { value: 'partial', label: 'Partial' }, { value: 'none', label: 'Open' }]} className="w-full [&>*]:flex-1" />
        {s.cladding.walls === 'partial' && mm('Wall height', s.cladding.wallHeight, (v) => sub('cladding', { wallHeight: v }), 300, 40000)}
        {mm('Sheet profile depth', s.cladding.profileDepth, (v) => sub('cladding', { profileDepth: v }), 5, 300)}
        {toggle('Skylights', s.skylights.enabled, (v) => sub('skylights', { enabled: v }))}
        {s.skylights.enabled && num('Every nth bay', s.skylights.everyNthBay, (v) => sub('skylights', { everyNthBay: v }), 1, 50)}
        {s.skylights.enabled && mm('Skylight width', s.skylights.width, (v) => sub('skylights', { width: v }), 300, 4000)}
        {toggle('Gutters & downpipes', s.gutters.enabled, (v) => sub('gutters', { enabled: v }))}
        {s.gutters.enabled && num('Downpipes per side', s.gutters.downpipesPerSide, (v) => sub('gutters', { downpipesPerSide: v }), 0, 40)}
      </Section>
      <Section title="Bases & foundations" defaultOpen={false}>
        {mm('Base plate length', s.basePlate.length, (v) => sub('basePlate', { length: v }), 50, 3000)}
        {mm('Base plate width', s.basePlate.width, (v) => sub('basePlate', { width: v }), 50, 3000)}
        {mm('Base plate thickness', s.basePlate.thickness, (v) => sub('basePlate', { thickness: v }), 4, 100)}
        {toggle('Anchor bolts', s.anchorBolts.enabled, (v) => sub('anchorBolts', { enabled: v }))}
        {s.anchorBolts.enabled && mm('Bolt diameter', s.anchorBolts.diameter, (v) => sub('anchorBolts', { diameter: v }), 8, 80)}
        {toggle('Conceptual foundations', s.foundations.enabled, (v) => sub('foundations', { enabled: v }))}
        {s.foundations.enabled && mm('Pad length', s.foundations.length, (v) => sub('foundations', { length: v }), 300, 6000)}
        {s.foundations.enabled && mm('Pad width', s.foundations.width, (v) => sub('foundations', { width: v }), 300, 6000)}
        {s.foundations.enabled && mm('Pad depth', s.foundations.depth, (v) => sub('foundations', { depth: v }), 200, 4000)}
        <p className="text-[11.5px] leading-snug text-muted-foreground">Foundation sizes are placeholders for drawings only. They are not designed.</p>
      </Section>
      <Section title="Crane runway" defaultOpen={!!s.crane?.enabled}>
        {toggle('Crane runway girders', !!s.crane?.enabled, (v) => set('crane', { enabled: v, railLevel: s.crane?.railLevel ?? Math.round(s.eaveHeight * 0.7), girder: s.crane?.girder ?? { shape: 'I', d: 450, b: 200, t: 9, tf: 14 }, offset: s.crane?.offset ?? 750 }))}
        {s.crane?.enabled && mm('Rail level', s.crane.railLevel, (v) => set('crane', { ...s.crane!, railLevel: v }), 1000, 40000)}
        {s.crane?.enabled && mm('Girder offset', s.crane.offset, (v) => set('crane', { ...s.crane!, offset: v }), 100, 3000, 'From the column line towards the inside')}
        {s.crane?.enabled && <ProfileField label="Runway girder" value={s.crane.girder} presets={presets} category="beam" onChange={(p) => set('crane', { ...s.crane!, girder: p })} disabled={readOnly} />}
        <p className="text-[11.5px] leading-snug text-muted-foreground">Runway girders, brackets and rails are drawn as indicative members. The crane and crane loads are not modelled.</p>
      </Section>
      <Section title="Materials" defaultOpen={false}>
        {matSelect('Primary steel', s.materials.steel, (v) => sub('materials', { steel: v }), (c) => c.includes('steel') || c === 'aluminium')}
        {matSelect('Secondary steel', s.materials.secondary, (v) => sub('materials', { secondary: v }), (c) => c.includes('steel') || c === 'aluminium')}
        {matSelect('Roof sheets', s.materials.roof, (v) => sub('materials', { roof: v }), (c) => c === 'roofing-sheet' || c === 'wall-panel')}
        {matSelect('Wall sheets', s.materials.wall, (v) => sub('materials', { wall: v }), (c) => c === 'wall-panel' || c === 'roofing-sheet')}
        {matSelect('Skylights', s.materials.skylight, (v) => sub('materials', { skylight: v }), (c) => c === 'roofing-sheet' || c === 'glass')}
        {matSelect('Concrete', s.materials.concrete, (v) => sub('materials', { concrete: v }), (c) => c === 'concrete')}
        {matSelect('Steel finish', s.materials.finish, (v) => sub('materials', { finish: v || undefined }), (c) => c === 'coating', true)}
      </Section>
      <TemplateParameters />
      <AssemblyList />
    </div>
  )
}

/** Parameters of the template the design came from that drive its assemblies. */
function TemplateParameters() {
  const model = useEditor((st) => st.model)
  const readOnly = useEditor((st) => !!st.readOnly)
  const commit = useEditor((st) => st.commit)
  const { byId } = useTemplateLibrary()
  const t = model?.meta.templateId ? byId.get(model.meta.templateId) : undefined
  const elements = model?.elements
  const params = React.useMemo(() => (t && elements ? t.parameters.filter((p) => p.target.to === 'element' && elements.some((e) => e.id === (p.target as { element: string }).element)) : []), [t, elements])
  if (!model || !t || !params.length) return null
  const values = parameterValues({ parameters: params }, model)
  return (
    <Section title="Template parameters">
      <ParameterForm layout="panel" parameters={params} values={values} disabled={readOnly} lengthUnit={model.units.display} onChange={(k, v) => { const p = params.find((x) => x.key === k); if (p) commit((m) => applyParameter(m, p, v)) }} />
      <p className="text-[11.5px] leading-snug text-muted-foreground">From the template “{t.name}”. Every parameter of an assembly is also in its Properties.</p>
    </Section>
  )
}

function AssemblyList() {
  const elements = useEditor((st) => st.model?.elements)
  const selection = useEditor((st) => st.selection)
  const select = useEditor((st) => st.select)
  const list = (elements ?? []).filter((e) => e.kind === 'assembly')
  if (!list.length) return null
  return (
    <Section title={`Assemblies (${list.length})`}>
      <ul className="grid gap-1">
        {list.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => select([e.id])} aria-pressed={selection.includes(e.id)} className={cn('flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-[12.5px] font-semibold transition-colors', selection.includes(e.id) ? 'border-primary bg-primary-soft text-primary-soft-foreground' : 'border-border hover:bg-hover')}>
              <span className="truncate">{e.name}</span>
              <span className="shrink-0 text-[11px] font-medium text-muted-foreground">{e.kind === 'assembly' ? (FAMILY_LIST.find((f) => f.id === e.family)?.label ?? e.family) : ''}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-[11.5px] leading-snug text-muted-foreground">Select an assembly to edit its parameters in Properties.</p>
    </Section>
  )
}

export { ProfileEditor, ProfileField }
/* -------------------------------------------------------------- Library */
function LibraryPanel() {
  const presets = useStudio((s) => s.components)
  const model = useEditor((s) => s.model)
  const readOnly = useEditor((s) => s.readOnly)
  const commit = useEditor((s) => s.commit)
  const select = useEditor((s) => s.select)
  const { parts, elements } = useSelectionInfo()
  const [q, setQ] = React.useState('')
  const [wall, setWall] = React.useState<WallSide>('front')
  const [openGroup, setOpenGroup] = React.useState<string | null>(PRESET_GROUPS[0]!.label)
  if (!model) return null
  const guard = () => {
    if (readOnly) toast.info(readOnly)
    return !readOnly
  }
  const center = (): V3 => {
    const s = model.structure
    return s ? [s.width / 2, s.length / 2, 0] : [0, 0, 0]
  }
  const openingOffset = (w: WallSide) => {
    const s = model.structure
    if (!s) return 0
    if (w === 'front' || w === 'rear') {
      const xs = [0, ...Array.from({ length: s.endWalls.posts }, (_, k) => (s.width * (k + 1)) / (s.endWalls.posts + 1)), s.width]
      let best = 0
      for (let i = 1; i < xs.length - 1; i++) if (xs[i + 1]! - xs[i]! > xs[best + 1]! - xs[best]!) best = i
      return (xs[best]! + xs[best + 1]!) / 2
    }
    const bay = s.length / s.bays
    return bay * (Math.floor(s.bays / 2) + 0.5)
  }
  const apply = (p: ComponentPreset) => {
    if (!guard() || !model.structure) return
    const next = applyPresetToStructure(model.structure, p)
    if (!next) return toast.info('This component does not configure the structure')
    commit((m) => ({ ...m, structure: next }))
    toast.success(`${p.name} applied to the structure`)
  }
  const insert = (p: ComponentPreset) => {
    if (!guard()) return
    const el = elementFromPreset(p, uid('el'), center(), { wall, offset: openingOffset(wall) })
    if (!el) return toast.info('This component cannot be inserted as an element')
    if (el.kind === 'opening' && !model.structure) return toast.error('Openings need a parametric structure with walls')
    commit((m) => ({ ...m, elements: [...m.elements, el] }))
    select([el.id])
    toast.success(`${p.name} inserted`, { description: el.kind === 'opening' ? `On the ${wall} wall. Adjust its position in Properties.` : 'Move it into place with the Move tool or Properties.' })
  }
  const assign = (p: ComponentPreset) => {
    if (!guard() || !p.profile) return
    const memberParts = parts.filter((x) => x.shape.type === 'member')
    const memberEls = elements.filter((e) => e.kind === 'member' || e.kind === 'arc')
    if (!memberParts.length && !memberEls.length) return toast.info('Select one or more members first')
    commit((m) => ({
      ...m,
      overrides: { ...m.overrides, ...Object.fromEntries(memberParts.map((x) => [x.id, { ...m.overrides[x.id], profile: p.profile }])) },
      elements: m.elements.map((e) => (memberEls.some((x) => x.id === e.id) && (e.kind === 'member' || e.kind === 'arc') ? { ...e, profile: p.profile! } : e)),
    }))
    toast.success(`${p.name} assigned to ${memberParts.length + memberEls.length} member${memberParts.length + memberEls.length === 1 ? '' : 's'}`)
  }
  const drawWith = (p: ComponentPreset) => {
    if (!guard() || !p.profile) return
    useEditor.getState().setActiveProfile(p.profile)
    useEditor.getState().setTool('line')
    if (useEditor.getState().view === '3d') useEditor.getState().setView('floor')
    toast.info(`Drawing members with ${profileLabel(p.profile)}`)
  }
  const insertFamily = (familyId: string) => {
    if (!guard()) return
    const el = newAssembly(uid('el'), familyId, center())
    if (!el) return
    commit((m) => ({ ...m, elements: [...m.elements, el] }))
    select([el.id])
    toast.success(`${el.name} inserted`, { description: 'Set its parameters in Properties and move it into place.' })
  }
  const needle = q.trim().toLowerCase()
  const families = FAMILY_LIST.filter((f) => !needle || `${f.label} ${f.description}`.toLowerCase().includes(needle))
  const familiesOpen = !!needle || openGroup === 'families'
  return (
    <div className="grid gap-2 p-2">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search components…" className="h-8 text-[13px]" aria-label="Search components" />
      <ParamRow label="Insert openings on">
        <NativeSelect value={wall} onChange={(e) => setWall(e.target.value as WallSide)} className="h-8 text-[12.5px]">
          <option value="front">Front wall</option>
          <option value="rear">Rear wall</option>
          <option value="left">Left wall</option>
          <option value="right">Right wall</option>
        </NativeSelect>
      </ParamRow>
      {families.length > 0 && (
        <div className="rounded-md border border-border">
          <button type="button" onClick={() => setOpenGroup(familiesOpen && !needle ? null : 'families')} aria-expanded={familiesOpen} className="flex w-full items-center justify-between px-2.5 py-2 text-left text-[12.5px] font-semibold">
            Parametric assemblies <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">{families.length}<ChevronRight className={cn('size-3.5 transition-transform', familiesOpen && 'rotate-90')} aria-hidden /></span>
          </button>
          {familiesOpen && (
            <ul className="grid divide-y divide-border border-t border-border">
              {families.map((f) => (
                <li key={f.id} className="grid gap-1.5 px-2.5 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold" title={f.label}>{f.label}</p>
                    <p className="line-clamp-2 text-[11px] text-muted-foreground">{f.description}</p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Button size="xs" variant="outline" onClick={() => insertFamily(f.id)} disabled={!!readOnly} aria-label={`Insert ${f.label}`}>Insert assembly</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {PRESET_GROUPS.map((g) => {
        const items = presets.filter((p) => p.status === 'active' && g.categories.includes(p.category) && (!needle || `${p.name} ${p.description} ${PRESET_LABELS[p.category]}`.toLowerCase().includes(needle)))
        if (!items.length) return null
        const open = !!needle || openGroup === g.label
        return (
          <div key={g.label} className="rounded-md border border-border">
            <button type="button" onClick={() => setOpenGroup(open && !needle ? null : g.label)} aria-expanded={open} className="flex w-full items-center justify-between px-2.5 py-2 text-left text-[12.5px] font-semibold">
              {g.label} <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">{items.length}<ChevronRight className={cn('size-3.5 transition-transform', open && 'rotate-90')} aria-hidden /></span>
            </button>
            {open && (
              <ul className="grid divide-y divide-border border-t border-border">
                {items.map((p) => {
                  const use = PRESET_USE[p.category]
                  const structureLevel = use !== 'opening' && use !== 'element' && use !== 'plate' && p.category !== 'beam'
                  return (
                    <li key={p.id} className="grid gap-1.5 px-2.5 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-semibold" title={p.name}>{p.name}</p>
                        <p className="text-[11px] text-muted-foreground">{PRESET_LABELS[p.category]}{p.profile ? ` · ${profileLabel(p.profile)}` : ''}</p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {structureLevel && model.structure && <Button size="xs" variant="outline" onClick={() => apply(p)} disabled={!!readOnly}>Apply to structure</Button>}
                        {(use === 'opening' || use === 'element' || use === 'plate' || (use === 'profile' && (p.category === 'beam' || p.category === 'column'))) && <Button size="xs" variant="outline" onClick={() => insert(p)} disabled={!!readOnly}>Insert</Button>}
                        {use === 'profile' && <Button size="xs" variant="ghost" onClick={() => assign(p)} disabled={!!readOnly}>Assign to selection</Button>}
                        {use === 'profile' && <Button size="xs" variant="ghost" onClick={() => drawWith(p)} disabled={!!readOnly}>Draw with</Button>}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------ Materials */
function MaterialsPanel() {
  const materials = useStudio((s) => s.materials)
  const readOnly = useEditor((s) => s.readOnly)
  const commit = useEditor((s) => s.commit)
  const { parts, elements } = useSelectionInfo()
  const target = parts.length + elements.length
  const assign = (id: string, finish: boolean) => {
    if (readOnly) return toast.info(readOnly)
    if (!target) return toast.info('Select elements or members first')
    const key = finish ? 'finishId' : 'materialId'
    commit((m) => ({
      ...m,
      overrides: { ...m.overrides, ...Object.fromEntries(parts.map((p) => [p.id, { ...m.overrides[p.id], [key]: id }])) },
      elements: m.elements.map((e) => (elements.some((x) => x.id === e.id) ? { ...e, [key]: id } : e)),
    }))
    toast.success(`${finish ? 'Finish' : 'Material'} assigned to ${target} item${target === 1 ? '' : 's'}`)
  }
  const useFor = (id: string, slot: keyof StructureParams['materials']) => {
    if (readOnly) return toast.info(readOnly)
    commit((m) => (m.structure ? { ...m, structure: { ...m.structure, materials: { ...m.structure.materials, [slot]: id } } } : m))
    toast.success('Structure material updated')
  }
  return (
    <div className="grid gap-1 p-2">
      <p className="px-1 pb-1 text-[11.5px] text-muted-foreground">{target ? `${target} selected — click a material to assign it.` : 'Select elements or members, then choose a material.'} Appearance comes from the material; engineering data stays in the library.</p>
      {materials.filter((m) => m.status === 'active').map((m) => (
        <div key={m.id} className="flex items-center gap-2 rounded-md px-1.5 py-1.5 hover:bg-hover">
          <button type="button" onClick={() => assign(m.id, m.category === 'coating')} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" disabled={!!readOnly}>
            <span className="size-6 shrink-0 rounded border border-border-strong" style={{ background: m.visual.colour, opacity: m.visual.opacity < 1 ? 0.6 : 1 }} aria-hidden />
            <span className="min-w-0">
              <span className="block truncate text-[12.5px] font-semibold">{m.name}</span>
              <span className="block text-[11px] text-muted-foreground">{m.category === 'coating' ? 'Finish / coating' : m.engineering.density ? `${m.engineering.density} kg/m³` : 'No density set'}</span>
            </span>
          </button>
          {m.category !== 'coating' && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={`Use ${m.name} for the structure`} disabled={!!readOnly}>
                  <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-52">
                <DropdownMenuLabel>Use for structure</DropdownMenuLabel>
                {([['steel', 'Primary steel'], ['secondary', 'Secondary steel'], ['roof', 'Roof sheets'], ['wall', 'Wall sheets'], ['skylight', 'Skylights'], ['concrete', 'Foundations'], ['bolts', 'Anchor bolts']] as const).map(([slot, label]) => (
                  <DropdownMenuItem key={slot} onSelect={() => useFor(m.id, slot)}>
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      ))}
    </div>
  )
}

/* --------------------------------------------------------------- Layers */
function LayersPanel() {
  const model = useEditor((s) => s.model)
  const readOnly = useEditor((s) => s.readOnly)
  const commit = useEditor((s) => s.commit)
  const active = useEditor((s) => s.activeLayer)
  const setActive = useEditor((s) => s.setActiveLayer)
  const gen = useGenerated()
  const [name, setName] = React.useState('')
  if (!model) return null
  const counts = new Map<string, number>()
  for (const p of gen?.parts ?? []) counts.set(p.layerId, (counts.get(p.layerId) ?? 0) + 1)
  for (const a of model.annotations) counts.set(a.layerId, (counts.get(a.layerId) ?? 0) + 1)
  const patch = (id: string, p: Partial<DesignModel['layers'][number]>) => commit((m) => ({ ...m, layers: m.layers.map((l) => (l.id === id ? { ...l, ...p } : l)) }))
  const toggle = (id: string, p: Partial<DesignModel['layers'][number]>) => {
    // Layer visibility is a view setting: allowed in read-only mode without touching history.
    if (readOnly) useEditor.setState((s) => (s.model ? { model: { ...s.model, layers: s.model.layers.map((l) => (l.id === id ? { ...l, ...p } : l)) } } : s))
    else patch(id, p)
  }
  return (
    <div className="grid gap-1 p-2">
      {model.layers.map((l) => (
        <div key={l.id} className={cn('flex items-center gap-1.5 rounded-md px-1.5 py-1', active === l.id && 'bg-selected')}>
          <button type="button" onClick={() => setActive(l.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left" title="Make active layer for new geometry">
            <span className="size-3 shrink-0 rounded-sm" style={{ background: l.colour }} aria-hidden />
            <span className={cn('min-w-0 flex-1 truncate text-[12.5px] font-medium', !l.visible && 'text-subtle-foreground')}>{l.name}</span>
            <span className="text-[11px] text-subtle-foreground tabular-nums">{counts.get(l.id) ?? 0}</span>
          </button>
          <Tooltip content={l.visible ? 'Hide layer' : 'Show layer'}>
            <Button variant="ghost" size="icon-xs" onClick={() => toggle(l.id, { visible: !l.visible })} aria-label={`${l.visible ? 'Hide' : 'Show'} ${l.name}`} aria-pressed={!l.visible}>
              {l.visible ? <Eye /> : <EyeOff />}
            </Button>
          </Tooltip>
          <Tooltip content={l.locked ? 'Unlock layer' : 'Lock layer'}>
            <Button variant="ghost" size="icon-xs" onClick={() => toggle(l.id, { locked: !l.locked })} aria-label={`${l.locked ? 'Unlock' : 'Lock'} ${l.name}`} aria-pressed={l.locked}>
              {l.locked ? <Lock /> : <LockOpen />}
            </Button>
          </Tooltip>
          {!l.system && (
            <Tooltip content="Delete layer (items move to Custom geometry)">
              <Button variant="ghost" size="icon-xs" disabled={!!readOnly} aria-label={`Delete ${l.name}`} onClick={() => commit((m) => ({ ...m, layers: m.layers.filter((x) => x.id !== l.id), elements: m.elements.map((e) => (e.layerId === l.id ? { ...e, layerId: 'ly-custom' } : e)), annotations: m.annotations.map((a) => (a.layerId === l.id ? { ...a, layerId: 'ly-annotations' } : a)) }))}>
                <Trash2 />
              </Button>
            </Tooltip>
          )}
        </div>
      ))}
      <form
        className="mt-2 flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (readOnly || !name.trim()) return
          const id = uid('ly')
          commit((m) => ({ ...m, layers: [...m.layers, { id, name: name.trim(), colour: '#7c3aed', visible: true, locked: false }] }))
          setActive(id)
          setName('')
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New layer name" className="h-8 text-[13px]" disabled={!!readOnly} aria-label="New layer name" />
        <Button size="sm" type="submit" disabled={!!readOnly || !name.trim()}>
          <Plus /> Add
        </Button>
      </form>
      <p className="px-1 pt-1 text-[11px] leading-snug text-muted-foreground">New geometry goes on the active (highlighted) layer. Hidden layers are left out of views and drawing sheets.</p>
    </div>
  )
}

/* -------------------------------------------------------------- Objects */
/* Tree rows are real components outside the panel, so React keeps them mounted (and focused) across edits. */
type SelectFn = ReturnType<typeof useEditor.getState>['select']
const TreeCtx = React.createContext<{ selection: string[]; select: SelectFn; open: Record<string, boolean>; toggle: (k: string) => void; searching: boolean }>({ selection: [], select: () => undefined, open: {}, toggle: () => undefined, searching: false })

function TreeRow({ id, label, hidden, locked, onEye, onLock, depth = 1 }: { id: string; label: string; hidden: boolean; locked: boolean; onEye: () => void; onLock: () => void; depth?: number }) {
  const { selection, select } = React.useContext(TreeCtx)
  return (
    <div className={cn('group flex items-center gap-1 rounded py-0.5 pr-1', selection.includes(id) ? 'bg-primary-soft/70' : 'hover:bg-hover')} style={{ paddingLeft: depth * 12 }}>
      <button type="button" onClick={(e) => select([id], e.shiftKey ? 'toggle' : 'replace')} aria-pressed={selection.includes(id)} className={cn('min-w-0 flex-1 truncate py-1 text-left text-[12px]', hidden && 'text-subtle-foreground line-through')}>
        {label}
      </button>
      <button type="button" onClick={onEye} aria-label={hidden ? `Show ${label}` : `Hide ${label}`} className="grid size-6 place-items-center rounded text-muted-foreground opacity-60 hover:bg-card hover:opacity-100">
        {hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
      </button>
      <button type="button" onClick={onLock} aria-label={locked ? `Unlock ${label}` : `Lock ${label}`} className="grid size-6 place-items-center rounded text-muted-foreground opacity-60 hover:bg-card hover:opacity-100">
        {locked ? <Lock className="size-3.5" /> : <LockOpen className="size-3.5" />}
      </button>
    </div>
  )
}

function TreeGroup({ k, label, count, children }: { k: string; label: string; count: number; children: React.ReactNode }) {
  const { open, toggle, searching } = React.useContext(TreeCtx)
  const expanded = !!open[k] || searching
  return (
    <div>
      <button type="button" onClick={() => toggle(k)} aria-expanded={expanded} className="flex w-full items-center gap-1 rounded py-1 text-left text-[12.5px] font-semibold hover:bg-hover">
        <ChevronRight className={cn('size-3.5 transition-transform', expanded && 'rotate-90')} aria-hidden />
        <span className="flex-1 truncate">{label}</span>
        <span className="pr-1 text-[11px] font-medium text-subtle-foreground">{count}</span>
      </button>
      {expanded && children}
    </div>
  )
}

function ObjectsPanel() {
  const model = useEditor((s) => s.model)
  const selection = useEditor((s) => s.selection)
  const select = useEditor((s) => s.select)
  const commit = useEditor((s) => s.commit)
  const readOnly = useEditor((s) => s.readOnly)
  const gen = useGenerated()
  const [open, setOpen] = React.useState<Record<string, boolean>>({ structure: true, elements: true })
  const [q, setQ] = React.useState('')
  const searching = !!q.trim()
  const tree = React.useMemo(() => ({ selection, select, open, toggle: (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] })), searching }), [selection, select, open, searching])
  if (!model || !gen) return null
  const needle = q.trim().toLowerCase()
  const structureParts = generateCached(model).parts.filter((p) => p.source === 'structure')
  const byCat = new Map<string, typeof structureParts>()
  for (const p of structureParts) if (!needle || p.label.toLowerCase().includes(needle)) byCat.set(p.category, [...(byCat.get(p.category) ?? []), p])
  const hiddenParts = Object.entries(model.overrides).filter(([, o]) => o.hidden).map(([id]) => id)
  const togglePart = (id: string, key: 'hidden' | 'locked') => !readOnly && commit((m) => ({ ...m, overrides: { ...m.overrides, [id]: { ...m.overrides[id], [key]: !m.overrides[id]?.[key] } } }))
  const toggleEl = (id: string, key: 'visible' | 'locked') => !readOnly && commit((m) => ({ ...m, elements: m.elements.map((e) => (e.id === id ? { ...e, [key]: !e[key] } : e)) }))
  const elements = model.elements.filter((e) => !needle || e.name.toLowerCase().includes(needle))
  const groups = model.groups.map((g) => ({ g, els: elements.filter((e) => e.groupId === g.id) })).filter((x) => x.els.length)
  const loose = elements.filter((e) => !e.groupId || !model.groups.some((g) => g.id === e.groupId))
  return (
    <TreeCtx.Provider value={tree}>
    <div className="grid gap-1 p-2">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find objects…" className="h-8 text-[13px]" aria-label="Find objects" />
      {hiddenParts.length > 0 && !readOnly && (
        <Button variant="ghost" size="xs" className="justify-start" onClick={() => commit((m) => ({ ...m, overrides: Object.fromEntries(Object.entries(m.overrides).map(([id, o]) => [id, { ...o, hidden: false }])) }))}>
          <Eye /> Show {hiddenParts.length} hidden generated member{hiddenParts.length === 1 ? '' : 's'}
        </Button>
      )}
      <TreeGroup k="structure" label="Parametric structure" count={structureParts.length}>
        {[...byCat.entries()].map(([cat, ps]) => (
          <TreeGroup key={cat} k={`cat:${cat}`} label={CATEGORY_LABELS[cat as keyof typeof CATEGORY_LABELS]} count={ps.length}>
            <div className="grid">
              {ps.slice(0, 300).map((p) => (
                <TreeRow key={p.id} id={p.id} label={p.label} hidden={!!model.overrides[p.id]?.hidden} locked={!!model.overrides[p.id]?.locked} onEye={() => togglePart(p.id, 'hidden')} onLock={() => togglePart(p.id, 'locked')} depth={2} />
              ))}
              {ps.length > 300 && <p className="px-6 py-1 text-[11px] text-muted-foreground">{ps.length - 300} more — use search</p>}
            </div>
          </TreeGroup>
        ))}
      </TreeGroup>
      <TreeGroup k="elements" label="Components & free geometry" count={model.elements.length}>
        {groups.map(({ g, els }) => (
          <TreeGroup key={g.id} k={`grp:${g.id}`} label={g.name} count={els.length}>
            {els.map((e) => (
              <TreeRow key={e.id} id={e.id} label={e.name} hidden={!e.visible} locked={e.locked} onEye={() => toggleEl(e.id, 'visible')} onLock={() => toggleEl(e.id, 'locked')} depth={2} />
            ))}
          </TreeGroup>
        ))}
        {loose.map((e) => (
          <TreeRow key={e.id} id={e.id} label={e.name} hidden={!e.visible} locked={e.locked} onEye={() => toggleEl(e.id, 'visible')} onLock={() => toggleEl(e.id, 'locked')} />
        ))}
        {!model.elements.length && <p className="px-5 py-1 text-[11.5px] text-muted-foreground">None yet. Draw or insert from the Library.</p>}
      </TreeGroup>
      <TreeGroup k="annotations" label="Dimensions & annotations" count={model.annotations.length}>
        {model.annotations.map((a) => (
          <TreeRow key={a.id} id={a.id} label={`${a.type === 'dim-linear' ? 'Dimension' : a.type === 'dim-angular' ? 'Angle' : a.type === 'dim-radial' ? 'Radius' : a.type === 'text' ? `Text "${a.text.slice(0, 18)}"` : a.type === 'leader' ? `Leader "${a.text.slice(0, 16)}"` : `Callout ${a.label}`} · ${a.view}`} hidden={!a.visible} locked={a.locked} onEye={() => !readOnly && commit((m) => ({ ...m, annotations: m.annotations.map((x) => (x.id === a.id ? { ...x, visible: !x.visible } : x)) }))} onLock={() => !readOnly && commit((m) => ({ ...m, annotations: m.annotations.map((x) => (x.id === a.id ? { ...x, locked: !x.locked } : x)) }))} />
        ))}
      </TreeGroup>
    </div>
    </TreeCtx.Provider>
  )
}
