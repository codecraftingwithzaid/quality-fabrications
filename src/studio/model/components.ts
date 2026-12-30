import { add, applyM3, axisAngleM3, dot, eulerToM3, m3ToEuler, mul, mulM3, rotateAbout, sub } from './math'
import { LAYER, MAT } from './constants'
import type { Element, ElementKind, OpeningType, PartCategory, Profile, StructureParams, V2, V3, WallSide } from './types'
import type { ComponentPreset, ParamRule, PresetCategory } from '../types'

/* ------------------------------------------------------- Library groups */
export const PRESET_GROUPS: { label: string; categories: PresetCategory[] }[] = [
  { label: 'Structural members', categories: ['column', 'beam', 'rafter', 'truss', 'purlin', 'girt', 'bracing', 'base-plate', 'connection-plate', 'stiffener'] },
  { label: 'Roof components', categories: ['roof-gable', 'roof-mono', 'roof-curved', 'roof-sheet', 'roof-panel', 'skylight', 'gutter', 'downpipe'] },
  { label: 'Building components', categories: ['wall-panel', 'door', 'shutter', 'window', 'vent', 'louver', 'partition'] },
  { label: 'Supporting components', categories: ['anchor-bolt', 'foundation', 'stair', 'platform', 'handrail', 'ladder', 'walkway'] },
]
export const PRESET_LABELS: Record<PresetCategory, string> = {
  column: 'Column', beam: 'Beam', rafter: 'Rafter', truss: 'Truss member', purlin: 'Purlin', girt: 'Girt', bracing: 'Bracing', 'base-plate': 'Base plate', 'connection-plate': 'Connection plate', stiffener: 'Stiffener',
  'roof-gable': 'Gable roof', 'roof-mono': 'Mono-slope roof', 'roof-curved': 'Curved roof', 'roof-sheet': 'Roof sheet', 'roof-panel': 'Roof panel', skylight: 'Skylight', gutter: 'Gutter', downpipe: 'Downpipe',
  'wall-panel': 'Wall panel', door: 'Door', shutter: 'Shutter', window: 'Window', vent: 'Ventilation opening', louver: 'Louver', partition: 'Partition',
  'anchor-bolt': 'Anchor bolt', foundation: 'Foundation (conceptual)', stair: 'Staircase', platform: 'Platform', handrail: 'Handrail', ladder: 'Ladder', walkway: 'Walkway',
}
export type PresetUse = 'profile' | 'base-plate' | 'plate' | 'roof' | 'sheet' | 'gutter' | 'downpipe' | 'opening' | 'element' | 'anchor' | 'foundation'
export const PRESET_USE: Record<PresetCategory, PresetUse> = {
  column: 'profile', beam: 'profile', rafter: 'profile', truss: 'profile', purlin: 'profile', girt: 'profile', bracing: 'profile',
  'base-plate': 'base-plate', 'connection-plate': 'plate', stiffener: 'plate',
  'roof-gable': 'roof', 'roof-mono': 'roof', 'roof-curved': 'roof', 'roof-sheet': 'sheet', 'roof-panel': 'sheet', skylight: 'sheet', 'wall-panel': 'sheet', gutter: 'gutter', downpipe: 'downpipe',
  door: 'opening', shutter: 'opening', window: 'opening', vent: 'opening', louver: 'opening', partition: 'element',
  'anchor-bolt': 'anchor', foundation: 'foundation', stair: 'element', platform: 'element', handrail: 'element', ladder: 'element', walkway: 'element',
}

export interface ParamSpec {
  key: string
  label: string
  unit?: 'mm' | '°' | ''
  kind?: 'number' | 'boolean'
  min?: number
  max?: number
  step?: number
}
const mm = (key: string, label: string, min = 1, max = 100000): ParamSpec => ({ key, label, unit: 'mm', min, max })
export const PRESET_PARAMS: Record<PresetCategory, ParamSpec[]> = {
  column: [], beam: [], rafter: [], truss: [], purlin: [], girt: [], bracing: [],
  'base-plate': [mm('length', 'Length', 50, 3000), mm('width', 'Width', 50, 3000), mm('thickness', 'Thickness', 4, 100)],
  'connection-plate': [mm('length', 'Length', 20, 3000), mm('width', 'Width', 20, 3000), mm('thickness', 'Thickness', 2, 100)],
  stiffener: [mm('length', 'Length', 20, 2000), mm('width', 'Width', 20, 1000), mm('thickness', 'Thickness', 2, 60)],
  'roof-gable': [{ key: 'pitch', label: 'Pitch', unit: '°', min: 1, max: 45, step: 0.5 }, mm('overhang', 'Overhang', 0, 3000)],
  'roof-mono': [{ key: 'pitch', label: 'Pitch', unit: '°', min: 1, max: 30, step: 0.5 }, mm('overhang', 'Overhang', 0, 3000)],
  'roof-curved': [mm('rise', 'Rise', 100, 20000), mm('overhang', 'Overhang', 0, 3000), { key: 'segments', label: 'Segments', unit: '', min: 4, max: 48 }],
  'roof-sheet': [mm('profileDepth', 'Profile depth', 5, 200)],
  'roof-panel': [mm('profileDepth', 'Panel depth', 20, 300)],
  skylight: [mm('width', 'Strip width', 300, 3000), { key: 'everyNthBay', label: 'Every nth bay', unit: '', min: 1, max: 20 }],
  'wall-panel': [mm('profileDepth', 'Profile depth', 5, 300)],
  gutter: [mm('width', 'Width', 80, 1000), mm('depth', 'Depth', 50, 600)],
  downpipe: [{ key: 'perSide', label: 'Downpipes per side', unit: '', min: 0, max: 40 }],
  door: [mm('width', 'Width', 600, 6000), mm('height', 'Height', 1800, 6000), mm('sill', 'Sill', 0, 2000)],
  shutter: [mm('width', 'Width', 1200, 12000), mm('height', 'Height', 1800, 10000), mm('sill', 'Sill', 0, 2000)],
  window: [mm('width', 'Width', 300, 6000), mm('height', 'Height', 300, 4000), mm('sill', 'Sill', 0, 6000)],
  vent: [mm('width', 'Width', 200, 4000), mm('height', 'Height', 200, 3000), mm('sill', 'Sill', 0, 10000)],
  louver: [mm('width', 'Width', 300, 4000), mm('height', 'Height', 300, 3000), mm('sill', 'Sill', 0, 10000)],
  partition: [mm('length', 'Length', 300, 60000), mm('thickness', 'Thickness', 25, 500), mm('height', 'Height', 300, 15000)],
  'anchor-bolt': [mm('diameter', 'Diameter', 8, 80), mm('length', 'Length', 100, 2000)],
  foundation: [mm('length', 'Length', 300, 6000), mm('width', 'Width', 300, 6000), mm('depth', 'Depth', 200, 4000)],
  stair: [mm('width', 'Width', 600, 3000), mm('rise', 'Total rise', 300, 10000), mm('going', 'Going', 200, 400), mm('maxRiser', 'Max riser', 120, 250), { key: 'handrails', label: 'Handrails', kind: 'boolean' }],
  platform: [mm('length', 'Length', 500, 30000), mm('width', 'Width', 500, 30000), mm('height', 'Deck level', 200, 15000), mm('deck', 'Deck thickness', 3, 300)],
  handrail: [mm('length', 'Length', 300, 60000), mm('height', 'Height', 600, 1500), mm('postSpacing', 'Post spacing', 300, 3000)],
  ladder: [mm('height', 'Height', 500, 15000), mm('width', 'Width', 300, 900), mm('rungSpacing', 'Rung spacing', 200, 400)],
  walkway: [mm('length', 'Length', 500, 60000), mm('width', 'Width', 450, 3000), { key: 'handrails', label: 'Handrails', kind: 'boolean' }],
}

/** Default parameter ranges (geometry sanity only — not design limits). */
export function presetRules(p: Pick<ComponentPreset, 'category' | 'rules'>): Record<string, ParamRule> {
  const base: Record<string, ParamRule> = {}
  for (const s of PRESET_PARAMS[p.category]) if (s.kind !== 'boolean') base[s.key] = { min: s.min, max: s.max }
  return { ...base, ...p.rules }
}

/* --------------------------------------------------------- Element fields */
export const ELEMENT_FIELDS: Record<ElementKind, ParamSpec[]> = {
  member: [{ key: 'roll', label: 'Roll', unit: '°', min: -180, max: 180 }],
  arc: [mm('radius', 'Radius', 10), { key: 'startAngle', label: 'Start angle', unit: '°', min: -360, max: 360 }, { key: 'endAngle', label: 'End angle', unit: '°', min: -360, max: 720 }, { key: 'segments', label: 'Segments', unit: '', min: 2, max: 96 }],
  box: [mm('size.0', 'Length (local X)'), mm('size.1', 'Width (local Y)'), mm('size.2', 'Height (local Z)')],
  cylinder: [mm('radius', 'Radius'), mm('height', 'Height')],
  prism: [mm('height', 'Extrusion')],
  opening: [mm('offset', 'Centre along wall', -100000), mm('width', 'Width', 200), mm('height', 'Height', 200), mm('sill', 'Sill', 0)],
  stair: [...PRESET_PARAMS.stair.slice(0, 4)],
  platform: [mm('size.0', 'Length', 500), mm('size.1', 'Width', 500), mm('height', 'Deck level', 200), mm('deck', 'Deck thickness', 3, 300)],
  ladder: PRESET_PARAMS.ladder,
  handrail: [mm('height', 'Height', 600, 1500), mm('postSpacing', 'Post spacing', 300, 3000)],
  walkway: [mm('width', 'Width', 450, 3000)],
  assembly: [],
  loft: [mm('height', 'Height')],
}

/** Geometry sanity ranges per element type, used by validation. */
export const ELEMENT_RULES: Partial<Record<ElementKind | OpeningType, Record<string, ParamRule>>> = {
  door: { width: { min: 600, max: 6000 }, height: { min: 1800, max: 6000 } },
  shutter: { width: { min: 1200, max: 12000 }, height: { min: 1800, max: 10000 } },
  window: { width: { min: 300, max: 6000 }, height: { min: 300, max: 4000 } },
  vent: { width: { min: 200, max: 4000 }, height: { min: 200, max: 3000 } },
  louver: { width: { min: 300, max: 4000 }, height: { min: 300, max: 3000 } },
  stair: { width: { min: 600, max: 3000 }, maxRiser: { min: 120, max: 250 }, going: { min: 200, max: 400 } },
  ladder: { width: { min: 300, max: 900 }, rungSpacing: { min: 200, max: 400 } },
  handrail: { height: { min: 600, max: 1500 } },
  walkway: { width: { min: 450, max: 3000 } },
}

/* ----------------------------------------------------------- Factories */
const CATEGORY_NAME: Partial<Record<PartCategory, string>> = { custom: 'Custom', beam: 'Beam', column: 'Column', partition: 'Partition', 'connection-plate': 'Plate', stiffener: 'Stiffener', foundation: 'Pad' }
function base(id: string, category: PartCategory, name?: string, layerId: string = category === 'custom' || category === 'beam' || category === 'column' ? LAYER.custom : LAYER.components) {
  return { id, name: name ?? CATEGORY_NAME[category] ?? 'Element', category, layerId, visible: true, locked: false, metadata: {} as Record<string, string> }
}
export const DEFAULT_MEMBER_PROFILE: Profile = { shape: 'RHS', d: 100, b: 100, t: 5 }

export const makeMember = (id: string, start: V3, end: V3, profile: Profile = DEFAULT_MEMBER_PROFILE, category: PartCategory = 'custom', name?: string): Element => ({ ...base(id, category, name ?? 'Member'), kind: 'member', start, end, profile, roll: 0 })
export const makeBox = (id: string, position: V3, size: V3, rotation: V3 = [0, 0, 0], category: PartCategory = 'custom', name?: string): Element => ({ ...base(id, category, name ?? 'Block'), kind: 'box', position, rotation, size })
export const makeCylinder = (id: string, position: V3, radius: number, height: number, rotation: V3 = [0, 0, 0]): Element => ({ ...base(id, 'custom', 'Cylinder'), kind: 'cylinder', position, rotation, radius, height })
export const makePrism = (id: string, position: V3, outline: [number, number][], height: number, rotation: V3 = [0, 0, 0]): Element => ({ ...base(id, 'custom', 'Polygon solid'), kind: 'prism', position, rotation, outline, height })
export const makeArc = (id: string, position: V3, rotation: V3, radius: number, startAngle: number, endAngle: number, profile: Profile = DEFAULT_MEMBER_PROFILE): Element => ({ ...base(id, 'custom', 'Curved member'), kind: 'arc', position, rotation, radius, startAngle, endAngle, profile, segments: 16 })

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

/** Creates a model element from a library preset. Returns null for presets that configure the structure instead. */
export function elementFromPreset(preset: ComponentPreset, id: string, at: V3, opts: { wall?: WallSide; offset?: number } = {}): Element | null {
  const p = preset.params
  const common = { ...base(id, presetPartCategory(preset.category), preset.name), presetId: preset.id, materialId: preset.materialId }
  switch (preset.category) {
    case 'door':
    case 'shutter':
    case 'window':
    case 'vent':
    case 'louver':
      return { ...common, layerId: LAYER.openings, kind: 'opening', type: preset.category, wall: opts.wall ?? 'front', offset: opts.offset ?? 0, width: num(p.width, 1000), height: num(p.height, 2100), sill: num(p.sill, 0) }
    case 'partition':
      return { ...common, kind: 'box', position: at, rotation: [0, 0, 0], size: [num(p.length, 4000), num(p.thickness, 100), num(p.height, 3000)] }
    case 'connection-plate':
    case 'stiffener':
      return { ...common, layerId: LAYER.custom, kind: 'box', position: at, rotation: [0, 0, 0], size: [num(p.length, 250), num(p.width, 150), num(p.thickness, 12)] }
    case 'stair':
      return { ...common, kind: 'stair', position: at, rotation: [0, 0, 0], width: num(p.width, 1000), rise: num(p.rise, 3000), going: num(p.going, 250), maxRiser: num(p.maxRiser, 180), handrails: p.handrails !== false }
    case 'platform':
      return { ...common, kind: 'platform', position: at, rotation: [0, 0, 0], size: [num(p.length, 6000), num(p.width, 4000)], height: num(p.height, 3000), deck: num(p.deck, 8), handrailSides: ['n', 'e', 'w'] }
    case 'handrail':
      return { ...common, kind: 'handrail', start: at, end: add(at, [num(p.length, 3000), 0, 0]), height: num(p.height, 1100), postSpacing: num(p.postSpacing, 1500) }
    case 'ladder':
      return { ...common, kind: 'ladder', position: at, rotation: [0, 0, 0], height: num(p.height, 4000), width: num(p.width, 450), rungSpacing: num(p.rungSpacing, 300) }
    case 'walkway':
      return { ...common, kind: 'walkway', start: at, end: add(at, [num(p.length, 6000), 0, 0]), width: num(p.width, 900), handrails: p.handrails !== false }
    case 'column':
      return preset.profile ? { ...common, layerId: LAYER.custom, kind: 'member', start: at, end: add(at, [0, 0, 3000]), profile: preset.profile, roll: 0 } : null
    case 'beam':
    case 'rafter':
    case 'purlin':
    case 'girt':
    case 'bracing':
    case 'truss':
      return preset.profile ? { ...common, layerId: LAYER.custom, kind: 'member', start: at, end: add(at, [3000, 0, 0]), profile: preset.profile, roll: 0 } : null
    default:
      return null
  }
}

export function presetPartCategory(c: PresetCategory): PartCategory {
  switch (c) {
    case 'roof-gable':
    case 'roof-mono':
    case 'roof-curved':
    case 'roof-panel':
      return 'roof-sheet'
    default:
      return c
  }
}

/** Applies a structure-level preset (profiles, roof, plates, sheets…). Returns null when not applicable. */
export function applyPresetToStructure(s: StructureParams, preset: ComponentPreset): StructureParams | null {
  const p = preset.params
  const prof = preset.profile
  switch (preset.category) {
    case 'column':
      return prof ? { ...s, frame: { ...s.frame, column: prof } } : null
    case 'rafter':
      return prof ? { ...s, frame: { ...s.frame, rafter: prof } } : null
    case 'truss':
      return prof ? { ...s, frame: { ...s.frame, ...(p.role === 'web' ? { web: prof } : { chord: prof }) } } : null
    case 'purlin':
      return prof ? { ...s, purlins: { ...s.purlins, profile: prof } } : null
    case 'girt':
      return prof ? { ...s, girts: { ...s.girts, profile: prof } } : null
    case 'bracing':
      return prof ? { ...s, bracing: { ...s.bracing, profile: prof } } : null
    case 'base-plate':
      return { ...s, basePlate: { length: num(p.length, s.basePlate.length), width: num(p.width, s.basePlate.width), thickness: num(p.thickness, s.basePlate.thickness) } }
    case 'roof-gable':
      return { ...s, roof: { ...s.roof, type: 'gable', pitch: num(p.pitch, s.roof.pitch), overhang: num(p.overhang, s.roof.overhang) } }
    case 'roof-mono':
      return { ...s, roof: { ...s.roof, type: 'mono', pitch: num(p.pitch, s.roof.pitch), overhang: num(p.overhang, s.roof.overhang) } }
    case 'roof-curved':
      return { ...s, roof: { ...s.roof, type: 'curved', rise: num(p.rise, s.roof.rise), overhang: num(p.overhang, s.roof.overhang), segments: num(p.segments, s.roof.segments) } }
    case 'roof-sheet':
    case 'roof-panel':
      return { ...s, cladding: { ...s.cladding, roof: true, profileDepth: num(p.profileDepth, s.cladding.profileDepth) }, materials: { ...s.materials, roof: preset.materialId ?? s.materials.roof } }
    case 'wall-panel':
      return { ...s, cladding: { ...s.cladding, walls: s.cladding.walls === 'none' ? 'full' : s.cladding.walls, profileDepth: num(p.profileDepth, s.cladding.profileDepth) }, materials: { ...s.materials, wall: preset.materialId ?? s.materials.wall } }
    case 'skylight':
      return { ...s, skylights: { enabled: true, width: num(p.width, s.skylights.width), everyNthBay: num(p.everyNthBay, s.skylights.everyNthBay) }, materials: { ...s.materials, skylight: preset.materialId ?? s.materials.skylight } }
    case 'gutter':
      return { ...s, gutters: { ...s.gutters, enabled: true, width: num(p.width, s.gutters.width), depth: num(p.depth, s.gutters.depth) } }
    case 'downpipe':
      return { ...s, gutters: { ...s.gutters, enabled: true, downpipesPerSide: num(p.perSide, s.gutters.downpipesPerSide) } }
    case 'anchor-bolt':
      return { ...s, anchorBolts: { enabled: true, diameter: num(p.diameter, s.anchorBolts.diameter), length: num(p.length, s.anchorBolts.length) } }
    case 'foundation':
      return { ...s, foundations: { enabled: true, length: num(p.length, s.foundations.length), width: num(p.width, s.foundations.width), depth: num(p.depth, s.foundations.depth) } }
    default:
      return null
  }
}

/* ---------------------------------------------------------- Transforms */
const linear = (el: Element): el is Extract<Element, { start: V3 }> => 'start' in el && 'end' in el
const placed = (el: Element): el is Extract<Element, { position: V3; rotation: V3 }> => 'position' in el && 'rotation' in el

export function translateElement(el: Element, d: V3): Element {
  if (linear(el)) return { ...el, start: add(el.start, d), end: add(el.end, d) }
  if (placed(el)) return { ...el, position: add(el.position, d) }
  if (el.kind === 'opening') return { ...el, offset: el.offset + (el.wall === 'front' || el.wall === 'rear' ? d[0] : d[1]), sill: Math.max(0, el.sill + d[2]) }
  return el
}

/** Rotates about a world axis through `pivot` (angle in radians). Hosted openings do not rotate. */
export function rotateElement(el: Element, axis: V3, angle: number, pivot: V3): Element {
  const m = axisAngleM3(axis, angle)
  if (linear(el)) return { ...el, start: rotateAbout(el.start, pivot, m), end: rotateAbout(el.end, pivot, m) }
  if (placed(el)) return { ...el, position: rotateAbout(el.position, pivot, m), rotation: m3ToEuler(mulM3(m, eulerToM3(el.rotation))) }
  return el
}

/** Scales by `f` about `pivot`; `keep` is the world axis (view normal) whose extent is preserved. */
export function scaleElement(el: Element, f: number, pivot: V3, keep: V3 | null): Element {
  const sp = (p: V3): V3 => {
    const d = sub(p, pivot)
    const k = keep ? dot(d, keep) : 0
    const along = keep ? mul(keep, k) : ([0, 0, 0] as V3)
    return add(add(pivot, along), mul(sub(d, along), f))
  }
  const keepLocal = (rotation: V3, localAxis: V3) => (keep ? Math.abs(dot(applyM3(eulerToM3(rotation), localAxis), keep)) > 0.9 : false)
  if (linear(el)) {
    const next = { ...el, start: sp(el.start), end: sp(el.end) }
    if (next.kind === 'walkway') next.width = el.kind === 'walkway' ? el.width * f : 0
    return next
  }
  if (!placed(el)) return el.kind === 'opening' ? { ...el, width: el.width * f, height: el.height * f } : el
  const position = sp(el.position)
  switch (el.kind) {
    case 'box':
      return { ...el, position, size: el.size.map((s, i) => (keepLocal(el.rotation, [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0]) ? s : s * f)) as V3 }
    case 'cylinder':
      return { ...el, position, radius: el.radius * f, height: keepLocal(el.rotation, [0, 0, 1]) ? el.height : el.height * f }
    case 'prism':
      return { ...el, position, outline: el.outline.map(([x, y]) => [x * f, y * f] as [number, number]), height: keepLocal(el.rotation, [0, 0, 1]) ? el.height : el.height * f }
    case 'arc':
      return { ...el, position, radius: el.radius * f }
    case 'loft': {
      const s2 = (pts: V2[]) => pts.map(([x, y]) => [x * f, y * f] as V2)
      return { ...el, position, bottom: s2(el.bottom), top: s2(el.top), height: keepLocal(el.rotation, [0, 0, 1]) ? el.height : el.height * f }
    }
    case 'platform':
      return { ...el, position, size: [el.size[0] * f, el.size[1] * f] }
    case 'stair':
      return { ...el, position, width: el.width * f, going: el.going * f }
    case 'ladder':
      return { ...el, position, height: el.height * f }
    default:
      return el
  }
}

/** Mirrors the copy offset used by duplicate / paste. */
export const DUPLICATE_OFFSET: V3 = [500, 500, 0]

/* ----------------------------------------------------------- Path utils */
export function getPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k]), obj)
}
export function setPath<T>(obj: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split('.')
  if (head === undefined) return obj
  const src = (obj ?? {}) as Record<string, unknown>
  const copy: Record<string, unknown> = Array.isArray(src) ? ([...(src as unknown[])] as unknown as Record<string, unknown>) : { ...src }
  copy[head] = rest.length ? setPath(src[head] ?? {}, rest.join('.'), value) : value
  return copy as T
}

export const MATERIAL_FOR_KIND: Partial<Record<ElementKind, string>> = { stair: MAT.steel, platform: MAT.steel, ladder: MAT.steel, handrail: MAT.steel, walkway: MAT.steel }
