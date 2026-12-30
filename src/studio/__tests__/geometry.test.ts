import { describe, expect, it } from 'vitest'
import { rotateElement, translateElement, makeBox, makeMember } from '../model/components'
import { defaultStructure, newModel } from '../model/defaults'
import { autoDims, userDims } from '../model/dimensions'
import { diffModels } from '../model/diff'
import { generate } from '../model/generate'
import { toRad } from '../model/math'
import { componentSchedule } from '../model/schedule'
import { exportDesign, modelHash, parseModel, stableStringify } from '../model/serialize'
import { buildSnapIndex, snapPoint } from '../model/snap'
import { formatLength, parseLength } from '../model/units'
import { validateModel } from '../model/validate'
import { partToPrim, projectView, type Prim } from '../model/views'
import type { DesignModel, Element } from '../model/types'

const materials = new Map<string, 'active' | 'archived'>([
  ['mat-ms-primer', 'active'], ['mat-galv', 'active'], ['mat-roof-cc', 'active'], ['mat-wall-cc', 'active'], ['mat-polycarbonate', 'active'], ['mat-concrete', 'active'], ['mat-glass', 'active'], ['mat-aluminium', 'active'],
])
const shed = (patch: (m: DesignModel) => void = () => {}) => {
  const m = newModel(defaultStructure())
  patch(m)
  return m
}
const count = (m: DesignModel, prefix: string) => generate(m).parts.filter((p) => p.id.startsWith(prefix)).length

describe('parametric shed (30 m × 15 m × 8 m, gable, 5 bays)', () => {
  const m = shed()
  const g = generate(m)
  it('derives frames, bays and roof heights from the parameters', () => {
    expect(g.issues).toHaveLength(0)
    expect(g.key!.frames).toBe(6)
    expect(g.key!.bay).toBe(6000)
    expect(g.key!.ridge).toBeCloseTo(8000 + 7500 * Math.tan(toRad(10)), 6)
    expect(g.key!.slopeLength).toBeCloseTo(7500 / Math.cos(toRad(10)), 6)
  })
  it('generates the expected members', () => {
    expect(count(m, 'col:')).toBe(12)
    expect(count(m, 'post:')).toBe(4)
    expect(count(m, 'raf:')).toBe(12)
    // ceil((7615.7 - 300) / 1400) + 1 = 7 purlins per slope, 2 slopes, 5 bays
    expect(count(m, 'pur:')).toBe(70)
    expect(count(m, 'bp:')).toBe(16)
    expect(count(m, 'ab:')).toBe(64)
    expect(count(m, 'fdn:')).toBe(16)
  })
  it('gives every part a unique, deterministic id', () => {
    const ids = g.parts.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(generate(shed()).parts.map((p) => p.id)).toEqual(ids)
  })
  it('regenerates when dimensions change', () => {
    const m4 = shed((x) => {
      x.structure!.bays = 4
      x.structure!.length = 24000
    })
    const g4 = generate(m4)
    expect(g4.key!.frames).toBe(5)
    expect(g4.parts.some((p) => p.id === 'col:F6:L')).toBe(false)
    const col = g4.parts.find((p) => p.id === 'col:F5:R')!
    expect(col.shape.type === 'member' && col.shape.start[1]).toBe(24000)
  })
  it('builds trusses, mono-slope and curved roofs', () => {
    const t = generate(shed((x) => (x.structure!.frame.system = 'truss')))
    expect(t.parts.filter((p) => p.category === 'truss').length).toBeGreaterThan(6 * 10)
    const mono = generate(shed((x) => (x.structure!.roof.type = 'mono')))
    expect(mono.key!.ridge).toBeCloseTo(8000 + 15000 * Math.tan(toRad(10)), 6)
    const curved = generate(shed((x) => Object.assign(x.structure!.roof, { type: 'curved', rise: 2500 })))
    expect(curved.key!.ridge).toBeCloseTo(10500, 3)
  })
  it('reports impossible parameters instead of generating', () => {
    const bad = generate(shed((x) => (x.structure!.width = -5)))
    expect(bad.issues[0]!.severity).toBe('error')
    expect(bad.parts.filter((p) => p.source === 'structure')).toHaveLength(0)
  })
})

describe('2D views share the model geometry', () => {
  const m = shed()
  const g = generate(m)
  const col = g.parts.find((p) => p.id === 'col:F1:L')!
  it('shows a column at its true size in elevation', () => {
    const prim = partToPrim(col, 'front')
    const w = prim.bbox[2] - prim.bbox[0]
    const h = prim.bbox[3] - prim.bbox[1]
    expect(w).toBeCloseTo(400, 6)
    expect(h).toBeCloseTo(8000 - 20, 6)
  })
  it('shows the section profile when a column is seen end-on in plan', () => {
    const prim = partToPrim(col, 'floor')
    expect(prim.outline).toHaveLength(12)
  })
  it('cuts columns in the floor plan and hides roof sheets except as overhead lines', () => {
    const prims = projectView(g, m, 'floor')
    expect(prims.find((p) => p.id === 'col:F1:L')!.style).toBe('cut')
    expect(prims.filter((p) => p.category === 'roof-sheet').every((p) => p.style === 'overhead')).toBe(true)
  })
  it('derives auto dimensions from the generated geometry', () => {
    const plan = autoDims(g, m, 'floor').filter((d) => d.kind === 'linear').map((d) => Math.round(d.value))
    expect(plan.filter((v) => v === 6000)).toHaveLength(5)
    expect(plan).toContain(30000)
    expect(plan).toContain(15000)
    const front = autoDims(g, m, 'front')
    expect(front.some((d) => d.kind === 'linear' && Math.abs(d.value - g.key!.ridge) < 1e-6)).toBe(true)
    expect(front.some((d) => d.kind === 'angular' && d.value === 10)).toBe(true)
  })
  it('keeps user dimensions associative when parameters change', () => {
    const withDim = shed((x) =>
      x.annotations.push({ id: 'd1', type: 'dim-linear', view: 'right', layerId: 'ly-dimensions', visible: true, locked: false, offset: -1000, orient: 'h', a: { pt: [0, 0], ref: { id: 'col:F1:R', handle: 'start' } }, b: { pt: [6000, 0], ref: { id: 'col:F2:R', handle: 'start' } } }),
    )
    expect(userDims(withDim, generate(withDim), 'right')[0]!.value).toBeCloseTo(6000, 6)
    withDim.structure!.bays = 6
    expect(userDims(withDim, generate(withDim), 'right')[0]!.value).toBeCloseTo(5000, 6)
  })
})

describe('snapping', () => {
  it('finds intersections and endpoints', () => {
    const prim = (id: string, outline: [number, number][]): Prim => ({ id, sel: id, category: 'custom', layerId: 'x', materialId: 'm', depth: 0, style: 'visible', locked: false, outline, lines: [], bbox: [-100, -100, 100, 100] })
    const idx = buildSnapIndex([prim('a', [[-100, 0], [100, 0]]), prim('b', [[0, -100], [0, 100]])], { parts: [], grids: { x: [], y: [] }, key: null, bounds: { min: [0, 0, 0], max: [0, 0, 0] }, issues: [] }, 'front')
    const s = { grid: true, gridSize: 50, endpoints: true, midpoints: false, centers: true, intersections: true }
    const hit = snapPoint([3, 2], idx, { ...s, endpoints: false }, 10)
    expect(hit.kind).toBe('intersection')
    expect(hit.pt[0]).toBeCloseTo(0)
    expect(snapPoint([98, 3], idx, s, 10).kind).toBe('endpoint')
    expect(snapPoint([40, 40], idx, s, 10)).toEqual({ pt: [50, 50], kind: 'grid' })
  })
})

describe('validation', () => {
  it('flags orphaned overrides after regeneration', () => {
    const m = shed((x) => (x.overrides['col:F6:L'] = { hidden: true }))
    m.structure!.bays = 4
    const issues = validateModel(m, generate(m), { materials })
    expect(issues.some((i) => i.id === 'orphan-overrides')).toBe(true)
  })
  it('flags openings outside the wall and overlapping openings', () => {
    const door = (id: string, offset: number): Element => ({ id, name: id, category: 'door', layerId: 'ly-openings', visible: true, locked: false, metadata: {}, kind: 'opening', type: 'door', wall: 'front', offset, width: 2000, height: 2400, sill: 0 })
    const m = shed((x) => x.elements.push(door('d1', 3000), door('d2', 3500), door('d3', 14800)))
    const ids = validateModel(m, generate(m), { materials }).map((i) => i.id)
    expect(ids).toContain('op-overlap:d1:d2')
    expect(ids).toContain('op-out:d3')
  })
  it('flags missing materials and floating members', () => {
    const m = shed((x) => x.elements.push({ ...makeMember('m1', [5000, 5000, 4000], [6000, 5000, 4000]), materialId: 'mat-unknown' }))
    const ids = validateModel(m, generate(m), { materials }).map((i) => i.id)
    expect(ids).toContain('mat-missing:mat-unknown')
    expect(ids).toContain('float:m1')
  })
  it('passes the reference shed with no errors', () => {
    const m = shed()
    expect(validateModel(m, generate(m), { materials }).filter((i) => i.severity === 'error')).toHaveLength(0)
  })
})

describe('persistence', () => {
  it('round-trips the model through the native format', () => {
    const m = shed((x) => x.elements.push(makeBox('b1', [1000, 1000, 0], [500, 500, 300])))
    const parsed = parseModel(exportDesign(m, { title: 't', number: 'n' }))
    expect(parsed.ok).toBe(true)
    if (parsed.ok) expect(stableStringify(parsed.model)).toBe(stableStringify(m))
  })
  it('rejects malformed files with a clear message', () => {
    const r = parseModel('{"schema":1,"structure":{"kind":"shed","length":"long"}}')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/structure/)
  })
  it('hashes equal models equally regardless of key order', async () => {
    const m = shed()
    const reorder = (v: unknown): unknown => (Array.isArray(v) ? v.map(reorder) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reorder(x)])) : v)
    const reordered = reorder(m) as DesignModel
    expect(Object.keys(reordered)[0]).not.toBe(Object.keys(m)[0])
    expect(await modelHash(reordered)).toBe(await modelHash(m))
  })
})

describe('units, transforms, diff and schedules', () => {
  it('parses and formats lengths', () => {
    expect(parseLength('30 m')).toBe(30000)
    expect(parseLength(`12'6"`)).toBe(3810)
    expect(parseLength('2.5', 'm')).toBe(2500)
    expect(parseLength('abc')).toBeNull()
    expect(formatLength(30000, 'm')).toBe('30 m')
    expect(formatLength(3810, 'ft-in')).toBe(`12'-6"`)
  })
  it('moves and rotates elements precisely', () => {
    const moved = translateElement(makeMember('m', [0, 0, 0], [1000, 0, 0]), [10, 20, 30])
    expect(moved.kind === 'member' && moved.end).toEqual([1010, 20, 30])
    const r = rotateElement(makeBox('b', [1000, 0, 0], [100, 100, 100]), [0, 0, 1], Math.PI / 2, [0, 0, 0])
    expect(r.kind === 'box' && r.rotation[2]).toBeCloseTo(90, 9)
    expect(r.kind === 'box' && r.position[1]).toBeCloseTo(1000, 9)
  })
  it('lists parameter changes between revisions', () => {
    const a = shed()
    const b = shed((x) => (x.structure!.length = 36000))
    expect(diffModels(a, b).params.map((p) => p.label)).toEqual(['Length'])
    expect(diffModels(a, structuredClone(a)).same).toBe(true)
  })
  it('schedules components with approximate weights', () => {
    const g = generate(shed())
    const { rows } = componentSchedule(g, new Map([['mat-ms-primer', { name: 'MS', density: 7850 }]]))
    const columns = rows.filter((r) => r.category === 'column' && r.description.startsWith('I 400'))
    expect(columns.reduce((t, r) => t + r.qty, 0)).toBe(12)
    expect(columns[0]!.weight).toBeGreaterThan(0)
  })
})
