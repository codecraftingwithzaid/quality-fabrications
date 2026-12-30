/**
 * Builds the inputs frozen in golden-inputs.json. Only run through `UPDATE_GOLDEN=1`; the stored JSON,
 * not this file, is what the golden test reads, so later refactors cannot change the inputs.
 */
import { deepMerge, defaultStructure, newModel } from '../../model/defaults'
import type { Annotation, DesignModel, Element, StructureParams } from '../../model/types'
import { legacySeedTemplates } from '../../catalogue/legacy-seeds'
import type { DeepPartial } from '../../types'

const T = '2026-11-02T06:30:00.000Z'
const base = (structure: StructureParams | null, elements: Element[] = []): DesignModel => {
  const m = newModel(structure)
  return { ...m, schema: 1 as DesignModel['schema'], elements, meta: { createdAt: T, updatedAt: T } }
}
const shed = (patch: DeepPartial<StructureParams>) => deepMerge(defaultStructure(), patch)
const common = { layerId: 'ly-components', visible: true, locked: false, metadata: {} }

const EVERY_KIND: Element[] = [
  { ...common, id: 'g-mem', name: 'Member', category: 'custom', layerId: 'ly-custom', kind: 'member', start: [2000, 3000, 0], end: [2000, 3000, 2500], profile: { shape: 'RHS', d: 100, b: 100, t: 5 }, roll: 0 },
  { ...common, id: 'g-arc', name: 'Arc', category: 'custom', layerId: 'ly-custom', kind: 'arc', position: [5000, 4000, 2000], rotation: [90, 0, 0], radius: 1500, startAngle: 0, endAngle: 180, profile: { shape: 'CHS', d: 60, b: 60, t: 3 }, segments: 12 },
  { ...common, id: 'g-box', name: 'Block', category: 'custom', layerId: 'ly-custom', kind: 'box', position: [8000, 6000, 0], rotation: [0, 0, 30], size: [1200, 800, 600] },
  { ...common, id: 'g-cyl', name: 'Cylinder', category: 'custom', layerId: 'ly-custom', kind: 'cylinder', position: [11000, 9000, 0], rotation: [0, 0, 0], radius: 400, height: 1800 },
  { ...common, id: 'g-prism', name: 'Prism', category: 'custom', layerId: 'ly-custom', kind: 'prism', position: [4000, 20000, 0], rotation: [0, 0, 15], outline: [[0, 0], [1500, 0], [1500, 900], [700, 1400], [0, 900]], height: 300 },
  { ...common, id: 'g-door', name: 'Door', category: 'door', layerId: 'ly-openings', kind: 'opening', type: 'door', wall: 'left', offset: 9000, width: 1000, height: 2100, sill: 0 },
  { ...common, id: 'g-win', name: 'Window', category: 'window', layerId: 'ly-openings', kind: 'opening', type: 'window', wall: 'right', offset: 15000, width: 1500, height: 1200, sill: 1200 },
  { ...common, id: 'g-lou', name: 'Louver', category: 'louver', layerId: 'ly-openings', kind: 'opening', type: 'louver', wall: 'rear', offset: 5000, width: 1200, height: 900, sill: 4500 },
  { ...common, id: 'g-sh', name: 'Shutter', category: 'shutter', layerId: 'ly-openings', kind: 'opening', type: 'shutter', wall: 'front', offset: 7500, width: 4000, height: 4500, sill: 0 },
  { ...common, id: 'g-stair', name: 'Stair', category: 'stair', kind: 'stair', position: [3000, 12000, 0], rotation: [0, 0, 90], width: 1000, rise: 3000, going: 250, maxRiser: 180, handrails: true },
  { ...common, id: 'g-plat', name: 'Platform', category: 'platform', kind: 'platform', position: [6000, 16000, 0], rotation: [0, 0, 0], size: [5000, 4000], height: 3000, deck: 8, handrailSides: ['n', 'e'] },
  { ...common, id: 'g-lad', name: 'Ladder', category: 'ladder', kind: 'ladder', position: [12000, 25000, 0], rotation: [0, 0, 0], height: 4000, width: 450, rungSpacing: 300 },
  { ...common, id: 'g-rail', name: 'Handrail', category: 'handrail', kind: 'handrail', start: [1000, 27000, 0], end: [7000, 27000, 0], height: 1100, postSpacing: 1500 },
  { ...common, id: 'g-walk', name: 'Walkway', category: 'walkway', kind: 'walkway', start: [1000, 28500, 2500], end: [9000, 28500, 2500], width: 900, handrails: true },
]
const NOTES: Annotation[] = [
  { id: 'g-dim', type: 'dim-linear', view: 'front', layerId: 'ly-dimensions', visible: true, locked: false, a: { pt: [0, 0], ref: { id: 'col:F1:L', handle: 'start' } }, b: { pt: [15000, 0], ref: { id: 'col:F1:R', handle: 'start' } }, offset: -1500, orient: 'h' },
  { id: 'g-txt', type: 'text', view: 'floor', layerId: 'ly-annotations', visible: true, locked: false, at: [5000, -3000], text: 'Note', size: 3.5, rotation: 0 },
  { id: 'g-ldr', type: 'leader', view: 'front', layerId: 'ly-annotations', visible: true, locked: false, tip: [7500, 4000], at: [9000, 6000], text: 'Shutter' },
]

export function buildGoldenInputs() {
  const templates = legacySeedTemplates()
  const models: Record<string, DesignModel> = {}
  for (const t of templates) models[t.id] = base(structuredClone(t.params), structuredClone(t.elements))
  const variants: Record<string, DeepPartial<StructureParams>> = {
    'v-flat': { roof: { type: 'flat' } },
    'v-mono-truss': { roof: { type: 'mono', pitch: 6 }, frame: { system: 'truss' } },
    'v-curved-truss': { roof: { type: 'curved', rise: 2200 }, frame: { system: 'truss' } },
    'v-partial-alt': { cladding: { walls: 'partial', wallHeight: 2500 }, bracing: { pattern: 'alternate' }, skylights: { enabled: true, everyNthBay: 1 } },
    'v-open-all': { cladding: { walls: 'none', roof: false }, girts: { sides: false, ends: false }, bracing: { pattern: 'all' }, gutters: { enabled: false }, foundations: { enabled: false }, anchorBolts: { enabled: false } },
    'v-one-bay': { length: 6000, bays: 1, endWalls: { posts: 0 } },
  }
  for (const [name, patch] of Object.entries(variants)) models[name] = base(shed(patch))
  const every = base(defaultStructure(), structuredClone(EVERY_KIND))
  every.overrides = { 'pur:B2:1.3': { hidden: true }, 'col:F3:L': { profile: { shape: 'I', d: 500, b: 200, t: 9, tf: 14 }, materialId: 'mat-ms-redoxide' }, 'raf:F2:1': { locked: true, note: 'Check' } }
  every.annotations = structuredClone(NOTES)
  models['every-kind'] = every
  models['free-geometry'] = base(null, structuredClone(EVERY_KIND.filter((e) => e.kind !== 'opening')))
  return { models, templates }
}
