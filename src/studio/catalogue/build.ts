/** Builders for built-in (system) templates. Templates are data; geometry comes from the families. */
import { LAYER } from '../model/constants'
import { deepMerge, defaultStructure } from '../model/defaults'
import { getFamily } from '../model/families'
import type { Feature, StructureType } from '../model/families/types'
import type { AssemblyElement, Element, FamilyParams, OpeningElement, ParamValue, RoofType, SheetSize, StructureParams, V3, ViewKey } from '../model/types'
import { paramFromField, SHED_LIMITATIONS, shedFeatures, shedParameters } from '../templates'
import type { DeepPartial, DrawingTemplate, PresetCategory, TemplateCategory, TemplateConfiguration, TemplateParameter, TemplateRanges, TemplateRule, TemplateScale } from '../types'

export const CATALOGUE_DATE = '2026-12-30T00:00:00.000Z'
const AUTHOR = 'system'

interface Common {
  id: string
  name: string
  category: TemplateCategory
  description: string
  scale: TemplateScale
  uses: string[]
  limitations?: string[]
  notes?: string[]
  support?: 'functional' | 'partial'
  supportNote?: string
  featured?: boolean
  tags?: string[]
  features?: Feature[]
  rules?: TemplateRule[]
  sheets?: { size: SheetSize; views: ViewKey[] }
  components?: PresetCategory[]
}
const base = (d: Common, rest: Partial<DrawingTemplate>): DrawingTemplate => ({
  id: d.id,
  name: d.name,
  category: d.category,
  description: d.description,
  status: 'published',
  version: 1,
  authorId: AUTHOR,
  createdAt: CATALOGUE_DATE,
  updatedAt: CATALOGUE_DATE,
  publishedAt: CATALOGUE_DATE,
  params: null,
  roofOptions: [],
  presets: {},
  configurations: [],
  elements: [],
  origin: 'system',
  family: 'free',
  parameters: [],
  scale: d.scale,
  structureType: 'free',
  features: d.features ?? [],
  components: d.components ?? [],
  rules: d.rules ?? [],
  docs: { summary: d.description, uses: d.uses, notes: d.notes ?? [], limitations: d.limitations ?? [] },
  support: d.support ?? 'functional',
  supportNote: d.supportNote,
  sheets: d.sheets,
  featured: d.featured,
  tags: d.tags ?? [],
  changelog: [{ version: 1, date: CATALOGUE_DATE, notes: 'Added to the template library.' }],
  ...rest,
})

/* ------------------------------------------------------- Assemblies */
export function assembly(id: string, family: string, name: string, params: FamilyParams, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], extra: Partial<AssemblyElement> = {}): AssemblyElement {
  const fam = getFamily(family)
  if (!fam) throw new Error(`Unknown family ${family}`)
  return { id, name, category: fam.category, layerId: LAYER.components, visible: true, locked: false, metadata: {}, kind: 'assembly', family, familyVersion: fam.version, position: at, rotation: rot, params: { ...fam.defaults, ...params }, ...extra }
}
type Expose = string | [string, [number, number]] | { key: string; range?: [number, number]; label?: string; element?: string; alsoSets?: TemplateParameter['alsoSets']; options?: string[] }
/** Exposes family fields of an element as template parameters. */
export function expose(el: AssemblyElement, list: Expose[], unit: 'mm' | 'm', keyPrefix = ''): TemplateParameter[] {
  const fam = getFamily(el.family)!
  return list.map((x) => {
    const spec = typeof x === 'string' ? { key: x } : Array.isArray(x) ? { key: x[0], range: x[1] } : x
    const field = fam.schema.find((f) => f.key === spec.key)
    if (!field) throw new Error(`${el.family} has no field ${spec.key}`)
    let p = paramFromField(field, el.id, { range: 'range' in spec ? spec.range : undefined, unit, key: keyPrefix + spec.key, label: 'label' in spec ? spec.label : undefined })
    if ('options' in spec && spec.options && p.options) p = { ...p, options: p.options.filter((o) => spec.options!.includes(o.value)) }
    return 'alsoSets' in spec && spec.alsoSets ? { ...p, alsoSets: spec.alsoSets } : p
  })
}

export interface FamDef extends Common {
  family: string
  params: FamilyParams
  elementName?: string
  expose: Expose[]
  configurations?: { id: string; name: string; description: string; values: Record<string, ParamValue> }[]
  /** Further elements (composites). Their parameters can be exposed with `extraParameters`. */
  extraElements?: Element[]
  extraParameters?: (main: AssemblyElement) => TemplateParameter[]
  structure?: StructureParams
}
export function fam(d: FamDef): DrawingTemplate {
  const f = getFamily(d.family)
  if (!f) throw new Error(`Unknown family ${d.family}`)
  const main = assembly('main', d.family, d.elementName ?? d.name, d.params)
  if (d.extraElements?.length) main.groupId = 'grp-main'
  const unit = d.scale === 'medium' || d.scale === 'large' ? 'm' : 'mm'
  return base(d, {
    params: d.structure ?? null,
    roofOptions: d.structure ? [d.structure.roof.type] : [],
    elements: [main, ...(d.extraElements ?? []).map((e) => ({ ...e, groupId: 'grp-main' }))],
    extras: d.extraElements?.length ? { groups: [{ id: 'grp-main', name: d.name }] } : undefined,
    family: d.family,
    parameters: [...expose(main, d.expose, unit), ...(d.extraParameters?.(main) ?? [])],
    structureType: f.structureType,
    features: [...new Set([...f.features, ...(d.features ?? [])])],
    configurations: (d.configurations ?? []).map((c): TemplateConfiguration => ({ ...c, patch: {} })),
    sheets: d.sheets ?? (f.sheetViews ? { size: 'A3', views: f.sheetViews } : undefined),
  })
}

/* -------------------------------------------------------------- Sheds */
export const shedOpening = (id: string, type: OpeningElement['type'], wall: OpeningElement['wall'], offset: number, width: number, height: number, sill = 0, name?: string): OpeningElement => ({
  id, name: name ?? (type === 'shutter' ? 'Rolling shutter' : type === 'door' ? 'Door' : type === 'window' ? 'Window' : type === 'louver' ? 'Louver' : 'Vent'), category: type, layerId: LAYER.openings, visible: true, locked: false, metadata: {}, kind: 'opening', type, wall, offset, width, height, sill,
})
export const CLOSED = { id: 'cfg-closed', name: 'Closed', description: 'Full height wall cladding on all sides.', patch: { cladding: { walls: 'full' as const }, girts: { sides: true, ends: true } } }
export const OPEN = { id: 'cfg-open', name: 'Open sided', description: 'Roof only, no wall cladding or girts.', patch: { cladding: { walls: 'none' as const }, girts: { sides: false, ends: false }, bracing: { walls: true } } }
export const PARTIAL = { id: 'cfg-partial', name: 'Partial walls', description: 'Wall cladding up to 3 m.', patch: { cladding: { walls: 'partial' as const, wallHeight: 3000 } } }
export interface ShedDef extends Common {
  patch: DeepPartial<StructureParams>
  ranges: TemplateRanges
  roofOptions?: RoofType[]
  openings?: Element[]
  assemblies?: Element[]
  assemblyParameters?: TemplateParameter[]
  configurations?: TemplateConfiguration[]
}
export function shed(d: ShedDef): DrawingTemplate {
  const params = deepMerge(defaultStructure(), d.patch)
  const roofOptions = d.roofOptions ?? [params.roof.type, ...(['gable', 'mono'] as RoofType[]).filter((r) => r !== params.roof.type)]
  return base(d, {
    params,
    ranges: d.ranges,
    roofOptions,
    presets: { column: 'cp-col-400', rafter: 'cp-raf-350', purlin: 'cp-pur-200', girt: 'cp-girt-150', bracing: 'cp-brace-rod' },
    configurations: d.configurations ?? [CLOSED, OPEN, PARTIAL],
    elements: [...(d.openings ?? []), ...(d.assemblies ?? [])],
    family: 'shed',
    parameters: [...shedParameters(d.ranges, roofOptions), ...(d.assemblyParameters ?? [])],
    structureType: 'building',
    features: [...new Set([...shedFeatures(params), ...(d.features ?? [])])],
    components: d.components ?? ['column', 'rafter', 'purlin', 'girt', 'bracing', 'roof-sheet', 'wall-panel', 'door', 'shutter', 'window', 'louver', 'gutter'],
    docs: { summary: d.description, uses: d.uses, notes: d.notes ?? [], limitations: [...(d.limitations ?? []), ...SHED_LIMITATIONS] },
  })
}
export const ranges = (length: [number, number], width: [number, number], eaveHeight: [number, number], bays: [number, number], pitch: [number, number]): TemplateRanges => ({ length, width, eaveHeight, bays, pitch })

/* ----------------------------------------------------- Catalogue only */
export function catalogueOnly(d: Omit<Common, 'support' | 'scale'> & { structureType: StructureType; reason: string; scale?: TemplateScale }): DrawingTemplate {
  return { ...base({ ...d, scale: d.scale ?? 'medium' }, { structureType: d.structureType, family: 'none' }), support: 'catalogue', supportNote: d.reason, docs: { summary: d.description, uses: d.uses, notes: d.notes ?? [], limitations: [d.reason, ...(d.limitations ?? [])] } }
}

/* ------------------------------------------------------------- Free */
export function freeTemplate(d: Common): DrawingTemplate {
  return base(d, { family: 'free', structureType: 'free' })
}
