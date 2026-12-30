import { insetPolygon } from './shapes'
import { dist, polygonArea } from './math'
import { CATEGORY_LABELS } from './generate'
import { profileArea, profileLabel } from './profiles'
import { PART_CATEGORIES, type Generated, type Part, type PartCategory } from './types'

export interface MaterialInfo {
  name: string
  density?: number
  thickness?: number
}

export interface ScheduleRow {
  mark: string
  category: PartCategory
  description: string
  qty: number
  /** Each, mm (linear items). */
  length?: number
  /** Total area m² (sheets, plates). */
  area?: number
  /** Approximate total weight in kg from nominal geometry × density; undefined when the density is unknown. */
  weight?: number
  materialId: string
  materialName: string
}

const PREFIX: Record<PartCategory, string> = {
  column: 'C', rafter: 'R', truss: 'T', beam: 'BM', purlin: 'P', girt: 'G', bracing: 'BR', 'eave-strut': 'ES', 'base-plate': 'BP', 'connection-plate': 'CP', stiffener: 'SF', 'anchor-bolt': 'AB', foundation: 'F',
  'roof-sheet': 'RS', skylight: 'SK', gutter: 'GU', downpipe: 'DP', 'wall-panel': 'WP', door: 'D', shutter: 'SH', window: 'W', vent: 'V', louver: 'LV', partition: 'PT',
  stair: 'ST', platform: 'PL', handrail: 'HR', ladder: 'LD', walkway: 'WK', custom: 'X',
  plate: 'PLT', shell: 'SL', infill: 'IN', accessory: 'AC',
}
const SHEETS = new Set<PartCategory>(['roof-sheet', 'skylight', 'wall-panel'])

function describe(part: Part): { key: string; description: string; length?: number; area: number; volume: number } {
  const s = part.shape
  switch (s.type) {
    case 'member': {
      const l = dist(s.start, s.end)
      return { key: `${profileLabel(s.profile)}|${Math.round(l)}`, description: profileLabel(s.profile), length: Math.round(l), area: 0, volume: profileArea(s.profile) * l }
    }
    case 'cylinder': {
      const l = dist(s.start, s.end)
      return { key: `cyl|${Math.round(s.radius * 2)}|${Math.round(l)}`, description: `Ø${Math.round(s.radius * 2)}`, length: Math.round(l), area: 0, volume: Math.PI * s.radius * s.radius * l }
    }
    case 'box': {
      const [a, b, c] = [...s.size].sort((m, n) => n - m) as [number, number, number]
      const sheet = SHEETS.has(part.category)
      return { key: sheet ? `sheet|${Math.round(c)}` : `box|${s.size.map(Math.round).join('x')}`, description: sheet ? `Profile depth ${Math.round(c)}` : `${Math.round(a)}×${Math.round(b)}×${Math.round(c)}`, area: a * b, volume: a * b * c }
    }
    case 'prism': {
      const area = Math.abs(polygonArea(s.outline))
      const sheet = SHEETS.has(part.category)
      return { key: sheet ? `sheet|${Math.round(s.height)}` : `prism|${Math.round(area)}|${Math.round(s.height)}`, description: sheet ? `Profile depth ${Math.round(s.height)}` : `Polygon ${Math.round(area / 1e6 * 100) / 100} m² × ${Math.round(s.height)}`, area, volume: area * s.height }
    }
    case 'loft': {
      // Prismatoid volume (exact for ruled solids between parallel polygons); shells subtract the inner solid.
      const mid = s.bottom.map((p, i) => [(p[0] + s.top[i]![0]) / 2, (p[1] + s.top[i]![1]) / 2] as [number, number])
      const solid = (b: typeof s.bottom, t: typeof s.top, m: typeof s.bottom) => (s.height / 6) * (Math.abs(polygonArea(b)) + 4 * Math.abs(polygonArea(m)) + Math.abs(polygonArea(t)))
      let volume = solid(s.bottom, s.top, mid)
      if (s.wall && s.wall > 0) volume -= solid(insetPolygon(s.bottom, s.wall), insetPolygon(s.top, s.wall), insetPolygon(mid, s.wall))
      const span = (r: typeof s.bottom) => Math.round(Math.max(...r.map((p) => Math.hypot(p[0], p[1]))) * 2)
      const round = s.bottom.length >= 12
      const d0 = span(s.bottom)
      const d1 = span(s.top)
      return { key: `loft|${d0}|${d1}|${Math.round(s.height)}|${s.wall ?? 0}`, description: `${round ? 'Cone' : 'Pyramid'} ${round ? 'Ø' : ''}${d0} → ${round ? 'Ø' : ''}${d1} × ${Math.round(s.height)}${s.wall ? `, t ${s.wall}` : ''}`, area: 0, volume: Math.max(0, volume) }
    }
  }
}

/**
 * Component schedule grouped by category, section, length and material. Weights are approximate
 * (nominal geometry × density) and are omitted when the material has no density. Sheet weights use
 * the material thickness when it is set.
 */
export function componentSchedule(gen: Generated, materials: Map<string, MaterialInfo>) {
  const groups = new Map<string, { row: ScheduleRow; order: number }>()
  for (const part of gen.parts) {
    if (part.hidden) continue
    const d = describe(part)
    const mat = materials.get(part.materialId)
    const key = `${part.category}|${d.key}|${part.materialId}`
    const sheet = SHEETS.has(part.category)
    const each = mat?.density ? (sheet ? (mat.thickness ? d.area * mat.thickness * 1e-9 * mat.density : undefined) : d.volume * 1e-9 * mat.density) : undefined
    const g = groups.get(key)
    if (g) {
      g.row.qty += 1
      if (g.row.area !== undefined) g.row.area += d.area / 1e6
      if (g.row.weight !== undefined && each !== undefined) g.row.weight += each
    } else {
      groups.set(key, {
        order: PART_CATEGORIES.indexOf(part.category),
        row: { mark: '', category: part.category, description: d.description, qty: 1, length: d.length, area: sheet || part.category === 'base-plate' ? d.area / 1e6 : undefined, weight: each, materialId: part.materialId, materialName: mat?.name ?? 'Unknown material' },
      })
    }
  }
  const rows = [...groups.values()].sort((a, b) => a.order - b.order || (b.row.length ?? 0) - (a.row.length ?? 0)).map((g) => g.row)
  const counters = new Map<PartCategory, number>()
  for (const r of rows) {
    const n = (counters.get(r.category) ?? 0) + 1
    counters.set(r.category, n)
    r.mark = `${PREFIX[r.category]}${n}`
  }
  const known = rows.filter((r) => r.weight !== undefined)
  return {
    rows,
    totals: {
      parts: rows.reduce((t, r) => t + r.qty, 0),
      weight: known.reduce((t, r) => t + (r.weight ?? 0), 0),
      weightComplete: known.length === rows.length,
      roofArea: rows.filter((r) => r.category === 'roof-sheet' || r.category === 'skylight').reduce((t, r) => t + (r.area ?? 0), 0),
      wallArea: rows.filter((r) => r.category === 'wall-panel').reduce((t, r) => t + (r.area ?? 0), 0),
    },
  }
}

/** Material schedule (quantities per material). */
export function materialSchedule(rows: ScheduleRow[]) {
  const map = new Map<string, { materialId: string; name: string; parts: number; length: number; area: number; weight?: number }>()
  for (const r of rows) {
    const m = map.get(r.materialId) ?? { materialId: r.materialId, name: r.materialName, parts: 0, length: 0, area: 0, weight: 0 }
    m.parts += r.qty
    m.length += (r.length ?? 0) * r.qty
    m.area += r.area ?? 0
    m.weight = m.weight === undefined || r.weight === undefined ? undefined : m.weight + r.weight
    map.set(r.materialId, m)
  }
  return [...map.values()]
}

export function scheduleCsv(rows: ScheduleRow[]) {
  const head = ['Mark', 'Category', 'Description', 'Qty', 'Length each (mm)', 'Area (m2)', 'Approx. weight (kg)', 'Material']
  const esc = (v: string | number | undefined) => {
    const s = v === undefined ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [head, ...rows.map((r) => [r.mark, CATEGORY_LABELS[r.category], r.description, r.qty, r.length, r.area?.toFixed(2), r.weight === undefined ? '' : Math.round(r.weight), r.materialName])].map((l) => l.map(esc).join(',')).join('\n')
}
