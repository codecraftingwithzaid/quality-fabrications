import { profileLabel } from './profiles'
import type { DesignModel, Element, Profile } from './types'

export const PARAM_LABELS: Record<string, string> = {
  length: 'Length', width: 'Width (span)', eaveHeight: 'Eave height', bays: 'Bays',
  'roof.type': 'Roof type', 'roof.pitch': 'Roof pitch', 'roof.rise': 'Roof rise', 'roof.overhang': 'Roof overhang', 'roof.segments': 'Roof segments',
  'frame.system': 'Frame system', 'frame.column': 'Column section', 'frame.rafter': 'Rafter section', 'frame.trussDepth': 'Truss depth', 'frame.trussPanels': 'Truss panels', 'frame.chord': 'Truss chord', 'frame.web': 'Truss web',
  'endWalls.posts': 'End wall posts', 'endWalls.post': 'End wall post section', 'purlins.spacing': 'Purlin spacing', 'purlins.profile': 'Purlin section',
  'girts.spacing': 'Girt spacing', 'girts.profile': 'Girt section', 'girts.sides': 'Side girts', 'girts.ends': 'End girts',
  'bracing.roof': 'Roof bracing', 'bracing.walls': 'Wall bracing', 'bracing.pattern': 'Bracing pattern', 'bracing.profile': 'Bracing section',
  'basePlate.length': 'Base plate length', 'basePlate.width': 'Base plate width', 'basePlate.thickness': 'Base plate thickness',
  'anchorBolts.enabled': 'Anchor bolts', 'anchorBolts.diameter': 'Anchor bolt diameter', 'anchorBolts.length': 'Anchor bolt length',
  'foundations.enabled': 'Foundations', 'foundations.length': 'Foundation length', 'foundations.width': 'Foundation width', 'foundations.depth': 'Foundation depth',
  'cladding.roof': 'Roof cladding', 'cladding.walls': 'Wall cladding', 'cladding.wallHeight': 'Partial wall height', 'cladding.profileDepth': 'Sheet profile depth',
  'skylights.enabled': 'Skylights', 'skylights.everyNthBay': 'Skylight bay interval', 'skylights.width': 'Skylight width',
  'gutters.enabled': 'Gutters', 'gutters.downpipesPerSide': 'Downpipes per side', 'gutters.width': 'Gutter width', 'gutters.depth': 'Gutter depth',
  'materials.steel': 'Primary steel material', 'materials.secondary': 'Secondary material', 'materials.roof': 'Roof sheet material', 'materials.wall': 'Wall sheet material', 'materials.skylight': 'Skylight material', 'materials.concrete': 'Concrete material', 'materials.bolts': 'Bolt material', 'materials.finish': 'Steel finish',
}

const isProfile = (v: unknown): v is Profile => !!v && typeof v === 'object' && 'shape' in v && 'd' in v
export function flatten(obj: unknown, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  if (isProfile(obj)) {
    out[prefix] = profileLabel(obj)
    return out
  }
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out)
    return out
  }
  out[prefix] = Array.isArray(obj) ? JSON.stringify(obj) : String(obj)
  return out
}

export interface ModelDiff {
  params: { path: string; label: string; from: string; to: string }[]
  added: { id: string; name: string }[]
  removed: { id: string; name: string }[]
  changed: { id: string; name: string; fields: string[] }[]
  overrides: number
  annotations: [number, number]
  sheets: [number, number]
  same: boolean
}

const stripEl = (e: Element) => JSON.stringify({ ...e, name: undefined })

/** Compares two models (previous → current). */
export function diffModels(a: DesignModel, b: DesignModel): ModelDiff {
  const fa = a.structure ? flatten(a.structure) : {}
  const fb = b.structure ? flatten(b.structure) : {}
  const params: ModelDiff['params'] = []
  for (const k of new Set([...Object.keys(fa), ...Object.keys(fb)])) {
    if (k === 'kind' || fa[k] === fb[k]) continue
    params.push({ path: k, label: PARAM_LABELS[k] ?? k, from: fa[k] ?? '—', to: fb[k] ?? '—' })
  }
  if (!!a.structure !== !!b.structure) params.unshift({ path: 'structure', label: 'Parametric structure', from: a.structure ? 'Yes' : 'None', to: b.structure ? 'Yes' : 'None' })
  const ea = new Map(a.elements.map((e) => [e.id, e]))
  const eb = new Map(b.elements.map((e) => [e.id, e]))
  const added = b.elements.filter((e) => !ea.has(e.id)).map((e) => ({ id: e.id, name: e.name }))
  const removed = a.elements.filter((e) => !eb.has(e.id)).map((e) => ({ id: e.id, name: e.name }))
  const changed: ModelDiff['changed'] = []
  for (const e of b.elements) {
    const prev = ea.get(e.id)
    if (!prev || stripEl(prev) === stripEl(e)) {
      if (prev && prev.name !== e.name) changed.push({ id: e.id, name: e.name, fields: ['name'] })
      continue
    }
    const fp = flatten(prev)
    const fn = flatten(e)
    changed.push({ id: e.id, name: e.name, fields: [...new Set([...Object.keys(fp), ...Object.keys(fn)])].filter((k) => fp[k] !== fn[k]) })
  }
  const oa = JSON.stringify(a.overrides)
  const ob = JSON.stringify(b.overrides)
  const overrides = oa === ob ? 0 : new Set([...Object.keys(a.overrides), ...Object.keys(b.overrides)].filter((k) => JSON.stringify(a.overrides[k]) !== JSON.stringify(b.overrides[k]))).size
  const annotations: [number, number] = [a.annotations.length, b.annotations.length]
  const sheets: [number, number] = [a.sheets.length, b.sheets.length]
  const same = !params.length && !added.length && !removed.length && !changed.length && !overrides && JSON.stringify(a.annotations) === JSON.stringify(b.annotations) && JSON.stringify(a.sheets) === JSON.stringify(b.sheets)
  return { params, added, removed, changed, overrides, annotations, sheets, same }
}
