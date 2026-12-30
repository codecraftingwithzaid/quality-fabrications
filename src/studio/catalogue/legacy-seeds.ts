/**
 * The ten templates seeded into browsers by the first Design Studio release (store version 1),
 * frozen exactly as they were. They are used to recognise unedited seeded copies during the store
 * migration and as the source of the built-in templates that kept these ids.
 */
import { deepMerge, defaultStructure } from '../model/defaults'
import { LAYER } from '../model/constants'
import type { Element, OpeningElement, Profile, RoofType, StructureParams } from '../model/types'
import type { DeepPartial } from '../types'

export type LegacyCategory = 'industrial-shed' | 'warehouse' | 'factory' | 'steel-structure' | 'commercial-shed' | 'parking-shed' | 'agricultural-shed' | 'workshop' | 'storage' | 'custom'
export interface LegacyRanges {
  length: [number, number]
  width: [number, number]
  eaveHeight: [number, number]
  bays: [number, number]
  pitch: [number, number]
}
export interface LegacyConfiguration {
  id: string
  name: string
  description: string
  patch: DeepPartial<StructureParams>
}
/** Template record as stored by store version 1. */
export interface LegacyTemplate {
  id: string
  name: string
  category: LegacyCategory
  description: string
  status: 'draft' | 'published' | 'archived'
  version: number
  authorId: string
  createdAt: string
  updatedAt: string
  publishedAt?: string
  params: StructureParams
  ranges: LegacyRanges
  roofOptions: RoofType[]
  presets: Partial<Record<'column' | 'rafter' | 'purlin' | 'girt' | 'bracing', string>>
  configurations: LegacyConfiguration[]
  elements: Element[]
  sourceProjectId?: string
}

export const LEGACY_SEED_TIME = '2026-11-02T06:30:00.000Z'
export const LEGACY_TEMPLATE_IDS = ['tpl-industrial-shed', 'tpl-warehouse', 'tpl-factory', 'tpl-steel-structure', 'tpl-commercial-shed', 'tpl-parking-shed', 'tpl-agricultural-shed', 'tpl-workshop', 'tpl-storage', 'tpl-custom'] as const

const T0 = LEGACY_SEED_TIME
const I = (d: number, b: number, t: number, tf: number): Profile => ({ shape: 'I', d, b, t, tf })
const opening = (id: string, type: OpeningElement['type'], wall: OpeningElement['wall'], offset: number, width: number, height: number, sill = 0, name?: string): OpeningElement => ({
  id, name: name ?? `${type === 'shutter' ? 'Rolling shutter' : type === 'door' ? 'Door' : type === 'window' ? 'Window' : type === 'louver' ? 'Louver' : 'Vent'}`, category: type, layerId: LAYER.openings, visible: true, locked: false, metadata: {}, kind: 'opening', type, wall, offset, width, height, sill,
})
const ranges = (length: [number, number], width: [number, number], eaveHeight: [number, number], bays: [number, number], pitch: [number, number]): LegacyRanges => ({ length, width, eaveHeight, bays, pitch })
const CLOSED = { id: 'cfg-closed', name: 'Closed', description: 'Full height wall cladding on all sides.', patch: { cladding: { walls: 'full' as const }, girts: { sides: true, ends: true } } }
const OPEN = { id: 'cfg-open', name: 'Open sided', description: 'Roof only, no wall cladding or girts.', patch: { cladding: { walls: 'none' as const }, girts: { sides: false, ends: false }, bracing: { walls: true } } }
const PARTIAL = { id: 'cfg-partial', name: 'Partial walls', description: 'Wall cladding up to 3 m.', patch: { cladding: { walls: 'partial' as const, wallHeight: 3000 } } }

const tpl = (id: string, name: string, category: LegacyCategory, description: string, patch: DeepPartial<StructureParams>, r: LegacyRanges, elements: Element[] = [], extra: Partial<LegacyTemplate> = {}): LegacyTemplate => ({
  id,
  name,
  category,
  description,
  status: 'published',
  version: 1,
  authorId: 'u-vikram',
  createdAt: T0,
  updatedAt: T0,
  publishedAt: T0,
  params: deepMerge(defaultStructure(), patch),
  ranges: r,
  roofOptions: ['gable', 'mono'],
  presets: { column: 'cp-col-400', rafter: 'cp-raf-350', purlin: 'cp-pur-200', girt: 'cp-girt-150', bracing: 'cp-brace-rod' },
  configurations: [CLOSED, OPEN, PARTIAL],
  elements,
  ...extra,
})

export function legacySeedTemplates(): LegacyTemplate[] {
  return [
    tpl('tpl-industrial-shed', 'Industrial shed — portal frame', 'industrial-shed', 'Portal frame shed with gable roof, girts, bracing and full cladding. Reference size 30 × 15 × 8 m.', {}, ranges([12000, 90000], [8000, 36000], [4000, 14000], [2, 15], [5, 20]), [opening('tpl-is-sh1', 'shutter', 'front', 7500, 4000, 4500)]),
    tpl('tpl-warehouse', 'Warehouse — 60 × 30 m', 'warehouse', 'Wide-span warehouse with skylights and truck shutters.', { length: 60000, width: 30000, eaveHeight: 10000, bays: 8, roof: { pitch: 6 }, frame: { column: I(600, 220, 10, 16), rafter: I(550, 200, 9, 14) }, endWalls: { posts: 4 }, purlins: { spacing: 1500 }, skylights: { enabled: true }, gutters: { downpipesPerSide: 6 }, basePlate: { length: 700, width: 400, thickness: 25 }, foundations: { length: 2000, width: 2000, depth: 1000 } }, ranges([30000, 150000], [18000, 60000], [6000, 16000], [4, 20], [3, 12]), [opening('tpl-wh-sh1', 'shutter', 'front', 9000, 5000, 6000), opening('tpl-wh-sh2', 'shutter', 'front', 21000, 5000, 6000), opening('tpl-wh-d1', 'door', 'left', 11250, 1000, 2100)]),
    tpl('tpl-factory', 'Factory building with skylights', 'factory', 'Production hall with skylight strips, windows and a main shutter.', { length: 48000, width: 24000, eaveHeight: 9000, bays: 8, roof: { pitch: 8 }, frame: { column: I(500, 200, 9, 14), rafter: I(450, 180, 8, 12) }, endWalls: { posts: 3 }, skylights: { enabled: true, everyNthBay: 2 } }, ranges([24000, 120000], [12000, 45000], [5000, 14000], [4, 20], [5, 15]), [opening('tpl-f-sh1', 'shutter', 'front', 9000, 5000, 5500), opening('tpl-f-w1', 'window', 'left', 9000, 1500, 1200, 1200), opening('tpl-f-w2', 'window', 'left', 21000, 1500, 1200, 1200), opening('tpl-f-w3', 'window', 'left', 33000, 1500, 1200, 1200)]),
    tpl('tpl-steel-structure', 'Steel truss structure', 'steel-structure', 'Truss roof on columns for long spans with light members.', { length: 36000, width: 18000, eaveHeight: 7000, bays: 6, roof: { pitch: 12 }, frame: { system: 'truss', trussDepth: 900, trussPanels: 10 }, endWalls: { posts: 2 } }, ranges([18000, 90000], [12000, 40000], [4000, 12000], [3, 15], [8, 20]), [], { roofOptions: ['gable', 'mono', 'curved'] }),
    tpl('tpl-commercial-shed', 'Commercial shed — mono-slope', 'commercial-shed', 'Mono-slope shed for showrooms and retail sheds.', { length: 20000, width: 12000, eaveHeight: 5000, bays: 4, roof: { type: 'mono', pitch: 5 }, endWalls: { posts: 1 }, frame: { column: I(300, 150, 7, 10), rafter: I(300, 150, 7, 10) }, gutters: { downpipesPerSide: 2 } }, ranges([8000, 40000], [6000, 18000], [3000, 8000], [2, 8], [3, 10]), [opening('tpl-cs-d1', 'door', 'front', 3000, 2000, 2400, 0, 'Entrance door'), opening('tpl-cs-w1', 'window', 'left', 7500, 2000, 1500, 1000), opening('tpl-cs-w2', 'window', 'left', 12500, 2000, 1500, 1000)], { roofOptions: ['mono', 'gable'] }),
    tpl('tpl-parking-shed', 'Parking shed', 'parking-shed', 'Open-sided mono-slope parking canopy.', { length: 25000, width: 6000, eaveHeight: 3000, bays: 5, roof: { type: 'mono', pitch: 5, overhang: 400 }, endWalls: { posts: 0 }, frame: { column: { shape: 'RHS', d: 200, b: 200, t: 8 }, rafter: I(250, 125, 6, 9) }, cladding: { walls: 'none' }, girts: { sides: false, ends: false }, bracing: { walls: false }, basePlate: { length: 350, width: 350, thickness: 16 }, foundations: { length: 1000, width: 1000, depth: 800 }, gutters: { downpipesPerSide: 3 } }, ranges([6000, 60000], [4500, 12000], [2400, 4500], [1, 15], [3, 10]), [], { roofOptions: ['mono', 'gable'], configurations: [OPEN] }),
    tpl('tpl-agricultural-shed', 'Agricultural shed — curved roof', 'agricultural-shed', 'Curved roof shed with low walls for farm storage.', { length: 30000, width: 12000, eaveHeight: 5000, bays: 6, roof: { type: 'curved', rise: 2000, overhang: 500 }, cladding: { walls: 'partial', wallHeight: 1500 }, endWalls: { posts: 1 }, frame: { column: I(300, 150, 7, 10), rafter: I(300, 150, 7, 10) } }, ranges([12000, 60000], [8000, 24000], [3000, 8000], [3, 15], [0, 0]), [], { roofOptions: ['curved', 'gable'], configurations: [PARTIAL, OPEN, CLOSED] }),
    tpl('tpl-workshop', 'Workshop with mezzanine', 'workshop', 'Compact workshop with a steel mezzanine and stair.', { length: 18000, width: 12000, eaveHeight: 6000, bays: 3, roof: { pitch: 15 }, endWalls: { posts: 1 }, frame: { column: I(350, 170, 8, 11), rafter: I(300, 150, 7, 10) } }, ranges([9000, 36000], [8000, 20000], [4500, 9000], [2, 8], [8, 20]), [
      opening('tpl-ws-sh1', 'shutter', 'front', 3000, 3500, 4000),
      { id: 'tpl-ws-pl', name: 'Mezzanine platform', category: 'platform', layerId: LAYER.components, visible: true, locked: false, metadata: {}, presetId: 'cp-platform', materialId: 'mat-checker', kind: 'platform', position: [9000, 14500, 0], rotation: [0, 0, 0], size: [5000, 4000], height: 3000, deck: 8, handrailSides: ['n', 'e', 'w'] },
      { id: 'tpl-ws-st', name: 'Mezzanine stair', category: 'stair', layerId: LAYER.components, visible: true, locked: false, metadata: {}, presetId: 'cp-stair', kind: 'stair', position: [7200, 8500, 0], rotation: [0, 0, 90], width: 1000, rise: 3000, going: 250, maxRiser: 180, handrails: true },
    ]),
    tpl('tpl-storage', 'Storage structure', 'storage', 'Closed storage shed with a single shutter.', { length: 24000, width: 10000, eaveHeight: 5000, bays: 4, roof: { pitch: 10 }, endWalls: { posts: 1 }, frame: { column: I(300, 150, 7, 10), rafter: I(300, 150, 7, 10) } }, ranges([9000, 48000], [6000, 18000], [3000, 8000], [2, 10], [5, 18]), [opening('tpl-st-sh1', 'shutter', 'front', 2500, 3500, 4000)]),
    tpl('tpl-custom', 'Custom structure — blank frame', 'custom', 'Bare two-bay frame to start a custom design.', { length: 12000, width: 8000, eaveHeight: 4500, bays: 2, endWalls: { posts: 0 }, frame: { column: I(250, 125, 6, 9), rafter: I(250, 125, 6, 9) }, cladding: { roof: false, walls: 'none' }, girts: { sides: false, ends: false }, gutters: { enabled: false } }, ranges([3000, 120000], [3000, 60000], [2400, 20000], [1, 40], [0, 45]), [], { roofOptions: ['gable', 'mono', 'curved', 'flat'], configurations: [] }),
  ]
}

/** Ids reserved by built-in templates (legacy seeds and the sys- prefix). */
export const isSystemTemplateId = (id: string) => id.startsWith('sys-') || (LEGACY_TEMPLATE_IDS as readonly string[]).includes(id)
