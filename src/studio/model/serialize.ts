import { z } from 'zod'
import { DEFAULT_LAYERS } from './generate'
import { defaultSheets } from './defaults'
import { SCHEMA_VERSION, type DesignModel } from './types'

const n = z.number().refine(Number.isFinite, 'Expected a finite number')
const v2 = z.tuple([n, n])
const v3 = z.tuple([n, n, n])
const profile = z.looseObject({ shape: z.enum(['I', 'C', 'Z', 'RHS', 'CHS', 'L', 'FLAT', 'ROD']), d: n, b: n, t: n, tf: n.optional(), lip: n.optional() })
const elBase = { id: z.string().min(1), name: z.string(), category: z.string(), layerId: z.string(), visible: z.boolean(), locked: z.boolean(), metadata: z.record(z.string(), z.string()).default({}) }
const placed = { position: v3, rotation: v3 }
const element = z.discriminatedUnion('kind', [
  z.looseObject({ ...elBase, kind: z.literal('member'), start: v3, end: v3, profile, roll: n }),
  z.looseObject({ ...elBase, ...placed, kind: z.literal('arc'), radius: n, startAngle: n, endAngle: n, profile, segments: n }),
  z.looseObject({ ...elBase, ...placed, kind: z.literal('box'), size: v3 }),
  z.looseObject({ ...elBase, ...placed, kind: z.literal('cylinder'), radius: n, height: n }),
  z.looseObject({ ...elBase, ...placed, kind: z.literal('prism'), outline: z.array(v2), height: n }),
  z.looseObject({ ...elBase, kind: z.literal('opening'), type: z.enum(['door', 'shutter', 'window', 'vent', 'louver']), wall: z.enum(['front', 'rear', 'left', 'right']), offset: n, width: n, height: n, sill: n }),
  z.looseObject({ ...elBase, ...placed, kind: z.literal('stair'), width: n, rise: n, going: n, maxRiser: n, handrails: z.boolean() }),
  z.looseObject({ ...elBase, ...placed, kind: z.literal('platform'), size: v2, height: n, deck: n, handrailSides: z.array(z.enum(['n', 's', 'e', 'w'])) }),
  z.looseObject({ ...elBase, ...placed, kind: z.literal('ladder'), height: n, width: n, rungSpacing: n }),
  z.looseObject({ ...elBase, kind: z.literal('handrail'), start: v3, end: v3, height: n, postSpacing: n }),
  z.looseObject({ ...elBase, kind: z.literal('walkway'), start: v3, end: v3, width: n, handrails: z.boolean() }),
])
const structure = z.looseObject({
  kind: z.literal('shed'),
  length: n,
  width: n,
  eaveHeight: n,
  bays: n,
  roof: z.looseObject({ type: z.enum(['gable', 'mono', 'curved', 'flat']), pitch: n, rise: n, overhang: n, segments: n }),
  frame: z.looseObject({ system: z.enum(['portal', 'truss']), column: profile, rafter: profile, trussDepth: n, trussPanels: n, chord: profile, web: profile }),
  endWalls: z.looseObject({ posts: n, post: profile }),
  purlins: z.looseObject({ spacing: n, profile }),
  girts: z.looseObject({ spacing: n, profile, sides: z.boolean(), ends: z.boolean() }),
  bracing: z.looseObject({ roof: z.boolean(), walls: z.boolean(), pattern: z.enum(['end-bays', 'alternate', 'all']), profile }),
  basePlate: z.looseObject({ length: n, width: n, thickness: n }),
  anchorBolts: z.looseObject({ enabled: z.boolean(), diameter: n, length: n }),
  foundations: z.looseObject({ enabled: z.boolean(), length: n, width: n, depth: n }),
  cladding: z.looseObject({ roof: z.boolean(), walls: z.enum(['full', 'partial', 'none']), wallHeight: n, profileDepth: n }),
  skylights: z.looseObject({ enabled: z.boolean(), everyNthBay: n, width: n }),
  gutters: z.looseObject({ enabled: z.boolean(), downpipesPerSide: n, width: n, depth: n }),
  materials: z.looseObject({ steel: z.string(), secondary: z.string(), roof: z.string(), wall: z.string(), skylight: z.string(), concrete: z.string(), bolts: z.string(), finish: z.string().optional() }),
})
const anchor = z.looseObject({ pt: v2, ref: z.looseObject({ id: z.string(), handle: z.string() }).optional() })
const annBase = { id: z.string(), view: z.enum(['floor', 'top', 'front', 'rear', 'left', 'right', 'section', 'detail']), layerId: z.string(), visible: z.boolean(), locked: z.boolean() }
const annotation = z.discriminatedUnion('type', [
  z.looseObject({ ...annBase, type: z.literal('dim-linear'), a: anchor, b: anchor, offset: n, orient: z.enum(['h', 'v', 'aligned']) }),
  z.looseObject({ ...annBase, type: z.literal('dim-angular'), vertex: anchor, a: anchor, b: anchor, radius: n }),
  z.looseObject({ ...annBase, type: z.literal('dim-radial'), target: z.string(), mode: z.enum(['radius', 'diameter']), angle: n }),
  z.looseObject({ ...annBase, type: z.literal('text'), at: v2, text: z.string(), size: n, rotation: n }),
  z.looseObject({ ...annBase, type: z.literal('leader'), tip: v2, at: v2, text: z.string() }),
  z.looseObject({ ...annBase, type: z.literal('callout'), tip: v2, at: v2, label: z.string(), text: z.string() }),
])
const modelSchema = z.looseObject({
  schema: z.number().int().min(1),
  units: z.looseObject({ display: z.enum(['mm', 'm', 'ft-in']), decimals: n }).optional(),
  setup: z.looseObject({ scale: n, boundary: z.looseObject({ enabled: z.boolean(), min: v2, max: v2 }), workElevation: n }).optional(),
  structure: structure.nullable(),
  overrides: z.record(z.string(), z.looseObject({})).optional(),
  elements: z.array(element).optional(),
  groups: z.array(z.looseObject({ id: z.string(), name: z.string() })).optional(),
  annotations: z.array(annotation).optional(),
  layers: z.array(z.looseObject({ id: z.string(), name: z.string(), colour: z.string(), visible: z.boolean(), locked: z.boolean() })).optional(),
  views: z.looseObject({ floorCut: n, sectionY: n, detail: z.looseObject({ parent: z.string(), center: v2, size: v2 }), autoDims: z.boolean() }).optional(),
  sheets: z.array(z.looseObject({ id: z.string(), number: z.string(), title: z.string(), size: z.enum(['A4', 'A3', 'A2']), orientation: z.enum(['landscape', 'portrait']), layout: z.enum(['1', '2h', '2v', '3', '4']), viewports: z.array(z.looseObject({ id: z.string(), kind: z.enum(['view', 'illustration', 'schedule', 'notes', 'index']), scale: n })) })).optional(),
  meta: z.looseObject({}).optional(),
})

export type ParseResult = { ok: true; model: DesignModel; migrated: boolean } | { ok: false; error: string }

/** Validates and migrates an imported or stored model. Never trusts the input shape. */
export function parseModel(input: unknown): ParseResult {
  let raw = input
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return { ok: false, error: 'The file is not valid JSON.' }
    }
  }
  if (raw && typeof raw === 'object' && 'model' in raw && (raw as { format?: string }).format === 'qf-design') raw = (raw as { model: unknown }).model
  const res = modelSchema.safeParse(raw)
  if (!res.success) {
    const first = res.error.issues[0]
    return { ok: false, error: first ? `Invalid design file at "${first.path.join('.') || 'root'}": ${first.message}` : 'Invalid design file.' }
  }
  const m = res.data as unknown as Partial<DesignModel> & { schema: number }
  if (m.schema > SCHEMA_VERSION) return { ok: false, error: `This design was saved by a newer version of the Studio (schema ${m.schema}).` }
  return { ok: true, model: normalizeModel(m), migrated: m.schema < SCHEMA_VERSION }
}

/** Fills fields added in later versions and repairs missing system layers. */
export function normalizeModel(m: Partial<DesignModel>): DesignModel {
  const now = new Date().toISOString()
  const layers = [...(m.layers ?? [])]
  for (const l of DEFAULT_LAYERS) if (!layers.some((x) => x.id === l.id)) layers.push({ ...l })
  const s = m.structure ?? null
  return {
    schema: SCHEMA_VERSION,
    units: m.units ?? { display: 'mm', decimals: 0 },
    setup: m.setup ?? { scale: 100, boundary: { enabled: false, min: [-5000, -5000], max: [20000, 20000] }, workElevation: 0 },
    structure: s,
    overrides: m.overrides ?? {},
    elements: m.elements ?? [],
    groups: m.groups ?? [],
    annotations: m.annotations ?? [],
    layers,
    views: m.views ?? { floorCut: 1200, sectionY: s ? Math.round(s.length / Math.max(1, s.bays) / 2) : 0, detail: { parent: 'section', center: [0, s?.eaveHeight ?? 3000], size: [3200, 2400] }, autoDims: true },
    sheets: m.sheets ?? defaultSheets('A3'),
    meta: { createdAt: now, updatedAt: now, ...(m.meta ?? {}) },
  }
}

/** JSON with sorted keys, so equal models always hash the same. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const keys = Object.keys(value as Record<string, unknown>).filter((k) => (value as Record<string, unknown>)[k] !== undefined).sort()
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`).join(',')}}`
}

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export const modelHash = (m: DesignModel) => sha256(stableStringify(m))

/** Native export wrapper. */
export function exportDesign(model: DesignModel, meta: { title: string; number: string; revision?: string }) {
  return JSON.stringify({ format: 'qf-design', version: SCHEMA_VERSION, exportedAt: new Date().toISOString(), ...meta, model }, null, 2)
}
