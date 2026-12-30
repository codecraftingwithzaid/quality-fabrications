/**
 * Template helpers shared by the catalogue, the store migration, New Design, the template editor and
 * validation: parameters and their targets, normalisation of stored templates, size classes.
 */
import { getPath, setPath } from './model/components'
import { getFamily } from './model/families'
import type { ParamField, StructureType } from './model/families/types'
import type { DesignModel, Element, ParamValue, RoofType, StructureParams } from './model/types'
import { toCategory, type DrawingTemplate, type ParamTarget, type TemplateParameter, type TemplateRanges, type TemplateScale } from './types'

/** Standing notice shown on template pages, New Design and generated sheets. */
export const STARTING_POINT_NOTICE = 'Design starting point. Sizes, connections and foundations are indicative and have not been designed or checked against any code. Structural design and review by a qualified engineer is required before fabrication or construction.'
export const SHED_LIMITATIONS = [
  'Member sizes, connections, base plates and foundations are indicative and have not been designed.',
  'Wind, seismic, crane and roof loads are not assessed.',
  'Haunches, tapered members and connection details are not modelled.',
]

const ROOF_LABEL: Record<RoofType, string> = { gable: 'Gable', mono: 'Mono-slope', curved: 'Curved', flat: 'Flat' }

/** The parameters New Design shows for shed templates (labels match the editor). */
export function shedParameters(r: TemplateRanges, roofOptions: RoofType[]): TemplateParameter[] {
  const S = (path: string): ParamTarget => ({ to: 'structure', path })
  return [
    { key: 'length', label: 'Length', group: 'Size', kind: 'length', target: S('length'), range: r.length, limit: [1000, 300000], unit: 'm' },
    { key: 'width', label: 'Width (span)', group: 'Size', kind: 'length', target: S('width'), range: r.width, limit: [1000, 120000], unit: 'm' },
    { key: 'eaveHeight', label: 'Eave height', group: 'Size', kind: 'length', target: S('eaveHeight'), range: r.eaveHeight, limit: [1000, 40000], unit: 'm' },
    { key: 'bays', label: 'Bays', group: 'Size', kind: 'count', target: S('bays'), range: r.bays, limit: [1, 200] },
    { key: 'roof', label: 'Roof type', group: 'Roof', kind: 'choice', target: S('roof.type'), options: roofOptions.map((v) => ({ value: v, label: ROOF_LABEL[v] })) },
    { key: 'pitch', label: 'Roof pitch', group: 'Roof', kind: 'angle', target: S('roof.pitch'), range: r.pitch[1] > 0 ? r.pitch : undefined, limit: [0.5, 45], step: 0.5, when: { key: 'roof', is: ['gable', 'mono'] } },
    { key: 'rise', label: 'Roof rise', group: 'Roof', kind: 'length', target: S('roof.rise'), limit: [100, 60000], unit: 'm', when: { key: 'roof', is: ['curved'] } },
  ]
}

export const SHED_PARAMETER_KEYS = ['length', 'width', 'eaveHeight', 'bays', 'roof', 'pitch', 'rise']
/** Ranges around a shed size, for templates that have none yet. */
export function rangesAround(s: StructureParams): TemplateRanges {
  const span = (v: number): [number, number] => [Math.round(v * 0.6), Math.round(v * 1.5)]
  return { length: span(s.length), width: span(s.width), eaveHeight: span(s.eaveHeight), bays: [Math.max(1, s.bays - 3), s.bays + 5], pitch: [Math.max(0, s.roof.pitch - 5), s.roof.pitch + 10] }
}
/** Rebuilds the standard shed parameters from the ranges and roof options; other parameters are kept. */
export function syncShedParameters<T extends Pick<DrawingTemplate, 'params' | 'ranges' | 'roofOptions' | 'parameters'>>(t: T): T {
  if (!t.params) return t
  const ranges = t.ranges ?? rangesAround(t.params)
  const roofOptions = t.roofOptions.length ? t.roofOptions : [t.params.roof.type]
  return { ...t, ranges, roofOptions, parameters: [...shedParameters(ranges, roofOptions), ...t.parameters.filter((p) => !(p.target.to === 'structure' && SHED_PARAMETER_KEYS.includes(p.key)))] }
}

/** A template parameter that edits one field of a family assembly element. */
export function paramFromField(field: ParamField, element: string, opts: { range?: [number, number]; unit?: 'mm' | 'm'; key?: string; label?: string } = {}): TemplateParameter {
  const key = opts.key ?? field.key
  const target: ParamTarget = { to: 'element', element, path: `params.${field.key}` }
  const prefix = key.includes('.') ? key.slice(0, key.lastIndexOf('.') + 1) : ''
  const when = field.when ? { key: prefix + field.when.key, is: field.when.is } : undefined
  const base = { key, label: opts.label ?? field.label, group: field.group, target, help: field.help, when }
  switch (field.type) {
    case 'choice':
      return { ...base, kind: 'choice', options: field.options }
    case 'boolean':
      return { ...base, kind: 'boolean' }
    case 'profile':
    case 'material':
      throw new Error(`Field ${field.key} cannot be a template parameter`)
    default:
      return { ...base, kind: field.type, limit: [field.min, field.max], range: opts.range, step: field.step, unit: field.type === 'length' ? opts.unit ?? 'mm' : undefined }
  }
}

/* ------------------------------------------------------------- Targets */
export function readTarget(model: Pick<DesignModel, 'structure' | 'elements'>, t: ParamTarget): unknown {
  if (t.to === 'structure') return model.structure ? getPath(model.structure, t.path) : undefined
  const el = model.elements.find((e) => e.id === t.element)
  const v = el ? getPath(el, t.path) : undefined
  return typeof v === 'number' && (t.scale !== undefined || t.offset !== undefined) ? (v - (t.offset ?? 0)) / (t.scale ?? 1) : v
}
export function writeTarget<M extends Pick<DesignModel, 'structure' | 'elements'>>(model: M, t: ParamTarget, value: ParamValue): M {
  if (t.to === 'structure') return model.structure ? { ...model, structure: setPath(model.structure, t.path, value) } : model
  const v = typeof value === 'number' ? value * (t.scale ?? 1) + (t.offset ?? 0) : value
  return { ...model, elements: model.elements.map((e) => (e.id === t.element ? setPath(e, t.path, v) : e)) }
}
export function applyParameter<M extends Pick<DesignModel, 'structure' | 'elements'>>(model: M, p: TemplateParameter, value: ParamValue): M {
  let m = writeTarget(model, p.target, value)
  for (const t of p.alsoSets ?? []) m = writeTarget(m, t, value)
  return m
}
export function parameterValues(t: Pick<DrawingTemplate, 'parameters'>, model: Pick<DesignModel, 'structure' | 'elements'>): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {}
  for (const p of t.parameters) {
    const v = readTarget(model, p.target)
    if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') out[p.key] = v
  }
  return out
}
/** A parameter with a condition shows when the controlling value matches (or is not a parameter itself). */
export const isVisible = (p: TemplateParameter, values: Record<string, ParamValue>) => !p.when || !(p.when.key in values) || p.when.is.includes(values[p.when.key] as ParamValue)
/** Hard-limit problems of entered values (these block creating a design). */
export function parameterProblems(t: Pick<DrawingTemplate, 'parameters'>, values: Record<string, ParamValue>): string[] {
  const out: string[] = []
  for (const p of t.parameters) {
    const v = values[p.key]
    if (!isVisible(p, values) || typeof v !== 'number' || !p.limit) continue
    if (!Number.isFinite(v) || v < p.limit[0] || v > p.limit[1]) out.push(`${p.label} must be between ${fmtParam(p, p.limit[0])} and ${fmtParam(p, p.limit[1])}`)
  }
  return out
}
export function outOfRange(t: Pick<DrawingTemplate, 'parameters'>, values: Record<string, ParamValue>): TemplateParameter[] {
  return t.parameters.filter((p) => {
    const v = values[p.key]
    return isVisible(p, values) && typeof v === 'number' && !!p.range && (v < p.range[0] || v > p.range[1])
  })
}
export function fmtParam(p: Pick<TemplateParameter, 'kind' | 'unit'>, v: number) {
  if (p.kind === 'angle') return `${Math.round(v * 10) / 10}°`
  if (p.kind === 'length') return p.unit === 'm' ? `${(v / 1000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} m` : `${Math.round(v)} mm`
  return String(Math.round(v * 100) / 100)
}

/* ----------------------------------------------------------- Size class */
export function sizeClass(bounds: { min: [number, number, number]; max: [number, number, number] }): TemplateScale {
  const d = Math.max(bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - Math.min(0, bounds.min[2]))
  return d < 2500 ? 'component' : d < 10000 ? 'small' : d < 40000 ? 'medium' : 'large'
}

export function shedFeatures(s: StructureParams): DrawingTemplate['features'] {
  const f: DrawingTemplate['features'] = ['roof', 'bracing', 'base-plates', 'openings']
  if (s.cladding.walls !== 'none') f.push('cladding')
  if (s.skylights.enabled) f.push('skylights')
  if (s.gutters.enabled) f.push('gutters')
  if (s.foundations.enabled) f.push('foundations')
  if ((s.spans ?? 1) > 1) f.push('multi-span')
  if (s.crane?.enabled) f.push('crane')
  return f
}

/* --------------------------------------------------------- Normalising */
type Stored = Partial<DrawingTemplate> & { id: string; name: string }
/**
 * Fills the fields added by the template library for templates stored by older versions (store
 * version 1) and for anything imported. Content (structure, elements) is never changed.
 */
export function normalizeTemplate(raw: Stored): DrawingTemplate {
  const params = (raw.params ?? null) as StructureParams | null
  const elements = (raw.elements ?? []) as Element[]
  const main = elements.find((e) => e.kind === 'assembly')
  const fam = main && main.kind === 'assembly' ? getFamily(main.family) : undefined
  const ranges = raw.ranges
  const roofOptions = raw.roofOptions?.length ? raw.roofOptions : params ? [params.roof.type] : []
  const parameters = raw.parameters ?? (params && ranges ? shedParameters(ranges, roofOptions) : [])
  const structureType: StructureType = raw.structureType ?? (params ? 'building' : fam ? fam.structureType : 'free')
  const scale: TemplateScale = raw.scale ?? (params ? (Math.max(params.length, params.width) < 40000 ? 'medium' : 'large') : 'small')
  return {
    id: raw.id,
    name: raw.name,
    category: toCategory(raw.category),
    description: raw.description ?? '',
    status: raw.status ?? 'draft',
    version: raw.version ?? 1,
    authorId: raw.authorId ?? '',
    createdAt: raw.createdAt ?? new Date().toISOString(),
    updatedAt: raw.updatedAt ?? raw.createdAt ?? new Date().toISOString(),
    publishedAt: raw.publishedAt,
    params,
    ranges,
    roofOptions,
    presets: raw.presets ?? {},
    configurations: (raw.configurations ?? []).map((c) => ({ ...c, patch: c.patch ?? {} })),
    elements,
    extras: raw.extras,
    sourceProjectId: raw.sourceProjectId,
    origin: raw.origin ?? 'company',
    basedOn: raw.basedOn,
    family: raw.family ?? (params ? 'shed' : main && main.kind === 'assembly' ? main.family : 'free'),
    parameters,
    scale,
    structureType,
    features: raw.features ?? (params ? shedFeatures(params) : fam ? [...fam.features] : []),
    components: raw.components ?? [],
    rules: raw.rules ?? [],
    docs: raw.docs ?? { summary: raw.description ?? '', uses: [], notes: [], limitations: params ? SHED_LIMITATIONS : fam ? fam.notes : [] },
    support: raw.support ?? 'functional',
    supportNote: raw.supportNote,
    sheets: raw.sheets,
    featured: raw.featured,
    tags: raw.tags ?? [],
    changelog: raw.changelog ?? [{ version: raw.version ?? 1, date: raw.publishedAt ?? raw.createdAt ?? new Date().toISOString(), notes: 'First version' }],
  }
}

/**
 * Limitations that apply to a design: those of the template it came from, then the standing notes
 * of every family it contains and of the parametric shed. Used for drawing sheet general notes.
 */
export function designLimitations(model: Pick<DesignModel, 'elements' | 'structure'>, template?: Pick<DrawingTemplate, 'docs'>): string[] {
  const out: string[] = []
  const push = (n: string) => !out.includes(n) && out.push(n)
  for (const n of template?.docs.limitations ?? []) push(n)
  for (const e of model.elements) if (e.kind === 'assembly') for (const n of getFamily(e.family)?.notes ?? []) push(n)
  if (model.structure) for (const n of SHED_LIMITATIONS) push(n)
  return out
}
/** General note naming the template a design started from, followed by its limitations. */
export function templateSheetNote(model: Pick<DesignModel, 'elements' | 'structure'>, template?: Pick<DrawingTemplate, 'name' | 'version' | 'docs'>): string | null {
  const limits = designLimitations(model, template)
  if (!template && !limits.length) return null
  const head = template ? `Started from template "${template.name}" v${template.version}, a design starting point: its default sizes are not engineered values.` : 'Parametric components use indicative default sizes that are not engineered values.'
  return limits.length ? `${head} Limitations: ${limits.join(' ')}` : head
}

/** Every limitation of a template: its own, then the standing notes of the families it uses. */
export function allLimitations(t: Pick<DrawingTemplate, 'docs' | 'elements' | 'params'>): string[] {
  const out = [...t.docs.limitations]
  for (const e of t.elements) if (e.kind === 'assembly') for (const n of getFamily(e.family)?.notes ?? []) if (!out.includes(n)) out.push(n)
  if (t.params) for (const n of SHED_LIMITATIONS) if (!out.includes(n)) out.push(n)
  return out
}
