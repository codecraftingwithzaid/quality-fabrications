import * as React from 'react'
import { Link } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import { Boxes, Construction, Cylinder, Factory, Footprints, RadioTower, Shapes, ShieldAlert, Umbrella, Warehouse, Wrench } from 'lucide-react'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/surface'
import { cn } from '@/lib/utils'
import { roleLabel, type Capability, CAPABILITY_LABELS } from '../access'
import { STATUS_META } from '../commerce'
import { useStudioAccess } from '../hooks'
import { newModel } from '../model/defaults'
import { generate } from '../model/generate'
import type { DesignModel, Element, PartCategory, StructureParams, ViewKey } from '../model/types'
import { projectAll, projectView, viewBounds, type Prim } from '../model/views'
import { useStudio } from '../store/studio-store'
import type { EffectiveStatus, TemplateCategory } from '../types'

export const TEMPLATE_CATEGORY_META: Record<TemplateCategory, { label: string; icon: LucideIcon; description: string }> = {
  'small-fabrication': { label: 'Small fabrication works', icon: Wrench, description: 'Tables, stands, skids, shelving, cabinets, brackets, grilles and machine guards.' },
  'access-systems': { label: 'Stairs, railings & access', icon: Footprints, description: 'Stairs, ladders, railings, balustrades, ramps, crossovers and catwalks.' },
  'storage-platforms': { label: 'Storage & platforms', icon: Boxes, description: 'Pallet and cantilever racking, shelving, mezzanines and work platforms.' },
  'sheds-warehouses': { label: 'Sheds & warehouses', icon: Warehouse, description: 'Portal frame sheds, warehouses, godowns, cold stores and open sheds.' },
  'structural-steel': { label: 'Structural steel systems', icon: Construction, description: 'Trusses, girders, portal and braced frames, pipe racks, bases and space frames.' },
  'factory-buildings': { label: 'Factory & industrial buildings', icon: Factory, description: 'Factories, workshops, multi-span and crane buildings, utility houses.' },
  'equipment-utilities': { label: 'Equipment & utilities', icon: Cylinder, description: 'Tanks, silos, hoppers, cyclones, stacks, ducts, skids and supports.' },
  'commercial-architectural': { label: 'Commercial & architectural', icon: Umbrella, description: 'Canopies, car parks, shelters, pergolas, facades, gates and cabins.' },
  infrastructure: { label: 'Large infrastructure', icon: RadioTower, description: 'Bridges, gantries, towers, masts, hangars and solar structures.' },
  'advanced-custom': { label: 'Advanced & custom', icon: Shapes, description: 'Domes, space frames, modular units, free-form and blank starting points.' },
}

export function ProjectStatusBadge({ status, size }: { status: EffectiveStatus; size?: 'sm' | 'md' }) {
  return <StatusBadge meta={STATUS_META[status]} size={size} />
}

/** Every unreviewed design carries this label (no structural certification is implied). */
export function ConceptualBadge({ approved, className }: { approved?: boolean; className?: string }) {
  return approved ? (
    <Badge tone="success" size="sm" className={className} title="Approved by an internal reviewer. This is not a structural certification.">
      Internally approved · not certified
    </Badge>
  ) : (
    <Badge tone="warning" size="sm" dot className={className} title="Not reviewed. Conceptual only.">
      Conceptual · not for construction
    </Badge>
  )
}

export function NoAccess({ capability }: { capability?: Capability }) {
  const { role } = useStudioAccess()
  return (
    <EmptyState
      icon={<ShieldAlert />}
      title={role === 'none' ? 'No Design Studio access' : 'Not available for your Studio role'}
      description={
        role === 'none' ? (
          'Your account does not have a Design Studio role. A Studio Administrator can grant one in Studio Settings → Access.'
        ) : (
          <>
            Your role ({roleLabel(role)}) cannot {capability ? CAPABILITY_LABELS[capability].toLowerCase() : 'open this page'}.
          </>
        )
      }
      action={
        <Button asChild variant="outline">
          <Link to={role === 'none' ? '/admin' : '/admin/studio'}>{role === 'none' ? 'Back to dashboard' : 'Studio overview'}</Link>
        </Button>
      }
    />
  )
}

/** Wraps Studio pages: members without the capability see an explanation, not the page. */
export function StudioGate({ cap = 'view', children }: { cap?: Capability; children: React.ReactNode }) {
  const access = useStudioAccess()
  if (!access.can(cap)) return <NoAccess capability={cap} />
  return <>{children}</>
}

const CATEGORY_FILL: Partial<Record<PartCategory, string>> = { foundation: '#a8a6a1', 'roof-sheet': '#9e3a2e', 'wall-panel': '#d9dee3', skylight: '#dfeef5', door: '#b8bec5', shutter: '#b8bec5', window: '#a9c8d8' }

export function useMaterialColours() {
  const materials = useStudio((s) => s.materials)
  return React.useMemo(() => new Map(materials.map((m) => [m.id, m.visual.colour])), [materials])
}

const NO_LAYERS: string[] = []
const previewCache = new Map<string, Prim[]>()
const NO_ELEMENTS: Element[] = []
const LOW_DETAIL = ['ly-secondary', 'ly-foundations']

function computePreview(base: string, build: () => DesignModel, view: ViewKey | 'iso', hidden: string[]) {
  const key = `${base}|${view}|${hidden.join(',')}`
  const hit = previewCache.get(key)
  if (hit) return { key, prims: hit }
  const model = build()
  const gen = generate(model)
  const set = new Set(hidden)
  const prims = view === 'iso' ? projectAll(gen, 'iso', { hiddenLayers: set }) : projectView(gen, model, view, { hiddenLayers: set })
  if (previewCache.size > 80) previewCache.delete(previewCache.keys().next().value!)
  previewCache.set(key, prims)
  return { key, prims }
}

/**
 * Vector preview generated from the model (no screenshots). Pass a whole `model` (with a stable
 * `cacheKey` when it is rebuilt often), or a `structure` and `elements`. Computed after the first
 * paint and cached, so pages with many cards render immediately. `detail="low"` leaves out
 * secondary members and foundations for small thumbnails.
 */
export const ModelPreview = React.memo(function ModelPreview({ structure = null, elements = NO_ELEMENTS, model, cacheKey, view = 'iso', className, label, detail = 'full' }: { structure?: StructureParams | null; elements?: Element[]; model?: DesignModel | (() => DesignModel); cacheKey?: string; view?: ViewKey | 'iso'; className?: string; label?: string; detail?: 'full' | 'low' }) {
  const colours = useMaterialColours()
  const hidden = detail === 'low' ? LOW_DETAIL : NO_LAYERS
  const [prims, setPrims] = React.useState<Prim[] | null>(null)
  React.useEffect(() => {
    let alive = true
    const build = (): DesignModel => (typeof model === 'function' ? model() : model ?? { ...newModel(structure), elements })
    const base = cacheKey ?? (model && typeof model !== 'function' ? JSON.stringify([model.structure, model.elements, model.overrides, model.views.sectionY, model.views.floorCut]) : JSON.stringify([structure, elements]))
    const run = () => alive && setPrims(computePreview(base, build, view, hidden).prims)
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
    const id = w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 400 }) : window.setTimeout(run, 0)
    return () => {
      alive = false
      if (w.cancelIdleCallback) w.cancelIdleCallback(id)
      else window.clearTimeout(id)
    }
  }, [structure, elements, model, cacheKey, view, hidden])
  if (!prims) return <div className={cn('h-full w-full animate-pulse rounded bg-muted/50', className)} role="img" aria-label={`${label ?? 'Model preview'} (loading)`} />
  if (!prims.length)
    return (
      <div className={cn('grid h-full w-full place-items-center text-center text-[12px] text-muted-foreground', className)} role="img" aria-label={`${label ?? 'Model preview'}: nothing to show`}>
        Nothing is generated in this view
      </div>
    )
  const box = viewBounds(prims) ?? [0, 0, 1, 1]
  const pad = Math.max(box[2] - box[0], box[3] - box[1]) * 0.04
  const vb = `${box[0] - pad} ${-box[3] - pad} ${box[2] - box[0] + pad * 2} ${box[3] - box[1] + pad * 2}`
  return (
    <svg viewBox={vb} className={cn('block h-full w-full', className)} role="img" aria-label={label ?? 'Model preview'} preserveAspectRatio="xMidYMid meet">
      <g transform="scale(1,-1)">
        {prims.map((p) => (
          <PrimShape key={p.id} prim={p} fill={view === 'iso' ? (colours.get(p.materialId) ?? CATEGORY_FILL[p.category] ?? '#8a8f96') : 'var(--card)'} />
        ))}
      </g>
    </svg>
  )
})

function PrimShape({ prim, fill }: { prim: Prim; fill: string }) {
  const pts = prim.outline.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ')
  const dashed = prim.style === 'overhead' || prim.style === 'hidden'
  return (
    <polygon
      points={pts}
      fill={dashed ? 'none' : fill}
      fillOpacity={prim.category === 'skylight' || prim.category === 'window' ? 0.55 : 1}
      stroke="currentColor"
      strokeOpacity={0.55}
      strokeWidth={0.6}
      strokeDasharray={dashed ? '3 2' : undefined}
      vectorEffect="non-scaling-stroke"
      strokeLinejoin="round"
    />
  )
}

export function Dimension({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-0.5 truncate font-display text-[15px] font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

export const metres = (mm: number) => `${(mm / 1000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} m`
