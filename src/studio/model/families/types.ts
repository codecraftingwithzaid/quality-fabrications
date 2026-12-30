import type { FamilyParams, GridLine, ParamValue, PartCategory, Profile, V3, ViewKey } from '../types'

/** Structure types used by the template library filters. */
export const STRUCTURE_TYPES = ['building', 'frame', 'truss', 'stair', 'railing', 'ladder', 'platform', 'rack', 'furniture', 'enclosure', 'panel', 'bracket', 'vessel', 'canopy', 'tower', 'bridge', 'solar', 'space-frame', 'dome', 'free'] as const
export type StructureType = (typeof STRUCTURE_TYPES)[number]
export const STRUCTURE_TYPE_LABELS: Record<StructureType, string> = {
  building: 'Building frame', frame: 'Beam-column frame', truss: 'Truss', stair: 'Stair or ramp', railing: 'Railing', ladder: 'Ladder', platform: 'Platform', rack: 'Rack', furniture: 'Table, stand or skid',
  enclosure: 'Enclosure or cabin', panel: 'Gate, panel or grille', bracket: 'Bracket or base', vessel: 'Tank, shell or stack', canopy: 'Canopy', tower: 'Lattice tower', bridge: 'Bridge or gantry', solar: 'Solar mounting',
  'space-frame': 'Space frame', dome: 'Dome', free: 'Free geometry',
}

/** Features used by the library filters (what a template generates). */
export const FEATURES = ['roof', 'cladding', 'openings', 'skylights', 'gutters', 'foundations', 'bracing', 'stairs', 'landings', 'handrails', 'infill', 'ladder', 'cage', 'decking', 'levels', 'castors', 'doors', 'shelves', 'louvres', 'glazing', 'nozzles', 'hopper', 'legs', 'saddles', 'platforms', 'crane', 'multi-span', 'cantilever', 'tilt', 'rotation', 'stacking', 'base-plates'] as const
export type Feature = (typeof FEATURES)[number]
export const FEATURE_LABELS: Record<Feature, string> = {
  roof: 'Roof', cladding: 'Cladding', openings: 'Openings', skylights: 'Skylights', gutters: 'Gutters', foundations: 'Conceptual foundations', bracing: 'Bracing', stairs: 'Stairs', landings: 'Landings', handrails: 'Handrails', infill: 'Infill panels', ladder: 'Ladder', cage: 'Safety cage', decking: 'Decking',
  levels: 'Multiple levels', castors: 'Castors', doors: 'Doors', shelves: 'Shelves', louvres: 'Louvres', glazing: 'Glazing', nozzles: 'Nozzles', hopper: 'Hopper', legs: 'Legs', saddles: 'Saddles', platforms: 'Platforms', crane: 'Crane runway', 'multi-span': 'Multiple spans', cantilever: 'Cantilever',
  tilt: 'Tilted', rotation: 'Rotational', stacking: 'Stacking', 'base-plates': 'Base plates',
}

/* ------------------------------------------------------------ Parameters */
interface FieldBase {
  key: string
  label: string
  group: string
  help?: string
  /** Shown only when another parameter has one of these values. */
  when?: { key: string; is: ParamValue[] }
}
export type ParamField =
  | (FieldBase & { type: 'length' | 'angle' | 'count' | 'number'; min: number; max: number; step?: number })
  | (FieldBase & { type: 'choice'; options: { value: string; label: string }[] })
  | (FieldBase & { type: 'boolean' })
  | (FieldBase & { type: 'profile' })
  | (FieldBase & { type: 'material' })

/** Typed, defaulted access to stored parameters (stored values are never trusted). */
export interface Reader {
  n(key: string): number
  i(key: string): number
  b(key: string): boolean
  s(key: string): string
  prof(key: string): Profile
  raw: FamilyParams
}

export interface DimHintLocal {
  a: V3
  b: V3
  /** Which side of the measured line the dimension goes (view-dependent sign). */
  side?: 1 | -1
  /** Extra offset steps away from the geometry (stacking dimensions). */
  level?: number
}
export interface FamilyOutput {
  metrics: Record<string, number>
  grids?: { x: GridLine[]; y: GridLine[] }
  dims?: DimHintLocal[]
  /** Fixed to a structure that is not part of the model (wall brackets, wall-mounted canopies). */
  attached?: boolean
  views?: { sectionY?: number; floorCut?: number }
}
export interface FamilyIssue {
  id: string
  severity: 'error' | 'warning' | 'info'
  message: string
  hint?: string
}

export interface FamilyDef {
  id: string
  /** Bump when stored parameters change meaning; `migrate` upgrades older ones. */
  version: number
  label: string
  description: string
  structureType: StructureType
  /** Category of parts that do not set their own. */
  category: PartCategory
  schema: ParamField[]
  defaults: FamilyParams
  features: Feature[]
  /** Standing limitations, shown on templates and drawing sheets. */
  notes: string[]
  /** Can be hosted on a shed wall (position follows the wall). */
  hostable?: boolean
  /** Views a drawing set for this family normally needs. */
  sheetViews?: ViewKey[]
  migrate?: (params: FamilyParams, from: number) => FamilyParams
  /** Hard geometric problems: nothing is generated. */
  problem: (r: Reader) => string | null
  build: (r: Reader, sink: import('./blocks').Sink) => FamilyOutput
  /** Soft checks (geometry and template guidance), never structural adequacy. */
  checks?: (r: Reader, out: FamilyOutput) => FamilyIssue[]
}
