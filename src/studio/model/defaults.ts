import { DEFAULT_LAYERS, MAT } from './constants'
import { SCHEMA_VERSION, type DesignModel, type SheetDef, type SheetSize, type StructureParams, type ViewKey } from './types'

/** The reference shed from the brief: 30 m × 15 m × 8 m, gable roof, 5 bays. */
export function defaultStructure(): StructureParams {
  return {
    kind: 'shed',
    length: 30000,
    width: 15000,
    eaveHeight: 8000,
    bays: 5,
    roof: { type: 'gable', pitch: 10, rise: 2500, overhang: 600, segments: 12 },
    frame: {
      system: 'portal',
      column: { shape: 'I', d: 400, b: 180, t: 8, tf: 12 },
      rafter: { shape: 'I', d: 350, b: 160, t: 7, tf: 11 },
      trussDepth: 900,
      trussPanels: 8,
      chord: { shape: 'C', d: 150, b: 75, t: 5.7, tf: 9 },
      web: { shape: 'L', d: 65, b: 65, t: 6 },
    },
    endWalls: { posts: 2, post: { shape: 'I', d: 250, b: 125, t: 6, tf: 9 } },
    purlins: { spacing: 1400, profile: { shape: 'C', d: 200, b: 65, t: 2, lip: 20 } },
    girts: { spacing: 1600, profile: { shape: 'C', d: 150, b: 65, t: 2, lip: 20 }, sides: true, ends: true },
    bracing: { roof: true, walls: true, pattern: 'end-bays', profile: { shape: 'ROD', d: 20, b: 20, t: 20 } },
    basePlate: { length: 500, width: 300, thickness: 20 },
    anchorBolts: { enabled: true, diameter: 24, length: 600 },
    foundations: { enabled: true, length: 1500, width: 1500, depth: 900 },
    cladding: { roof: true, walls: 'full', wallHeight: 3000, profileDepth: 28 },
    skylights: { enabled: false, everyNthBay: 2, width: 1100 },
    gutters: { enabled: true, downpipesPerSide: 3, width: 300, depth: 200 },
    materials: { steel: MAT.steel, secondary: MAT.galv, roof: MAT.roof, wall: MAT.wall, skylight: MAT.skylight, concrete: MAT.concrete, bolts: MAT.bolts },
  }
}

let seq = 0
const vid = () => `vp-${Date.now().toString(36)}-${(seq++).toString(36)}`

/** Sheet set for a drawing package. Views that are not included are skipped. */
export function defaultSheets(size: SheetSize = 'A3', views: ViewKey[] = ['floor', 'top', 'front', 'rear', 'left', 'right', 'section', 'detail'], illustrations = 1): SheetDef[] {
  const has = (v: ViewKey) => views.includes(v)
  const sheets: SheetDef[] = []
  const add = (title: string, layout: SheetDef['layout'], viewports: SheetDef['viewports']) => {
    if (!viewports.length) return
    sheets.push({ id: `sh-${sheets.length + 1}-${vid()}`, number: `S-${String(sheets.length + 1).padStart(2, '0')}`, title, size, orientation: 'landscape', layout, viewports })
  }
  add('General arrangement', '3', [
    ...(illustrations > 0 ? [{ id: vid(), kind: 'illustration' as const, scale: 0, title: 'Isometric view' }] : []),
    { id: vid(), kind: 'index', scale: 0, title: 'Drawing index' },
    { id: vid(), kind: 'notes', scale: 0, title: 'General notes' },
  ])
  const plans = (['floor', 'top'] as const).filter(has)
  add(plans.length > 1 ? 'Plans' : plans[0] === 'top' ? 'Roof plan' : 'Floor plan', plans.length > 1 ? '2h' : '1', plans.map((v) => ({ id: vid(), kind: 'view' as const, view: v, scale: 0 })))
  const elev = (['front', 'rear', 'left', 'right'] as const).filter(has)
  add('Elevations', elev.length > 2 ? '4' : elev.length === 2 ? '2v' : '1', elev.map((v) => ({ id: vid(), kind: 'view' as const, view: v, scale: 0 })))
  const sec = (['section', 'detail'] as const).filter(has)
  add(sec.length > 1 ? 'Section and detail' : 'Section', sec.length > 1 ? '2h' : '1', sec.map((v) => ({ id: vid(), kind: 'view' as const, view: v, scale: 0 })))
  add('Component schedule', '1', [{ id: vid(), kind: 'schedule', scale: 0, title: 'Component schedule' }])
  return sheets
}

export function newModel(structure: StructureParams | null, opts: { units?: DesignModel['units']['display']; scale?: number; sheets?: SheetDef[]; templateId?: string; templateVersion?: number } = {}): DesignModel {
  const now = new Date().toISOString()
  const bay = structure ? structure.length / Math.max(1, structure.bays) : 6000
  return {
    schema: SCHEMA_VERSION,
    units: { display: opts.units ?? 'mm', decimals: 0 },
    setup: { scale: opts.scale ?? 100, boundary: { enabled: false, min: [-5000, -5000], max: [(structure?.width ?? 10000) + 5000, (structure?.length ?? 10000) + 5000] }, workElevation: 0 },
    structure,
    overrides: {},
    elements: [],
    groups: [],
    annotations: [],
    layers: DEFAULT_LAYERS.map((l) => ({ ...l })),
    views: { floorCut: 1200, sectionY: Math.round(bay / 2), detail: { parent: 'section', center: [0, structure?.eaveHeight ?? 3000], size: [3200, 2400] }, autoDims: true },
    sheets: opts.sheets ?? defaultSheets('A3'),
    meta: { templateId: opts.templateId, templateVersion: opts.templateVersion, createdAt: now, updatedAt: now },
  }
}

/** Deep merge used by template configurations (arrays replace). */
export function deepMerge<T>(base: T, patch: unknown): T {
  if (patch === undefined || patch === null) return base
  if (typeof base !== 'object' || base === null || Array.isArray(base) || typeof patch !== 'object' || Array.isArray(patch)) return patch as T
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) out[k] = deepMerge(out[k], v)
  return out as T
}
