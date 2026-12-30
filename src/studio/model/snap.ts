import { boxesOverlap, boxInside, dist2, distToSegment, pointInPolygon, round, segmentIntersection, type Box2 } from './math'
import { shapeHandles } from './shapes'
import { proj, type Prim } from './views'
import type { Generated, ProjectionKey, V2 } from './types'

export type SnapKind = 'endpoint' | 'midpoint' | 'center' | 'intersection' | 'grid' | 'none'
export interface SnapResult {
  pt: V2
  kind: SnapKind
  ref?: { id: string; handle: string }
}
export interface SnapSettings {
  grid: boolean
  gridSize: number
  endpoints: boolean
  midpoints: boolean
  centers: boolean
  intersections: boolean
}
export const SNAP_LABEL: Record<SnapKind, string> = { endpoint: 'Endpoint', midpoint: 'Midpoint', center: 'Centre', intersection: 'Intersection', grid: 'Grid', none: 'Free' }

interface SnapPoint {
  pt: V2
  kind: 'endpoint' | 'midpoint' | 'center'
  ref?: { id: string; handle: string }
}
export interface SnapIndex {
  points: SnapPoint[]
  segments: { a: V2; b: V2 }[]
}

/** Snap candidates for a view: member end/mid points, outline vertices and edges, centres. */
export function buildSnapIndex(prims: Prim[], gen: Generated, pk: ProjectionKey, extra: V2[] = []): SnapIndex {
  const points: SnapPoint[] = []
  const segments: { a: V2; b: V2 }[] = []
  const shown = new Set(prims.map((p) => p.id))
  for (const part of gen.parts) {
    if (!shown.has(part.id)) continue
    for (const h of shapeHandles(part.shape)) {
      const kind = h.handle === 'mid' ? 'midpoint' : h.handle === 'center' ? 'center' : 'endpoint'
      points.push({ pt: proj(pk, h.p), kind, ref: { id: part.id, handle: h.handle } })
    }
  }
  for (const p of prims) {
    if (p.circle) {
      points.push({ pt: p.circle.c, kind: 'center' })
      continue
    }
    const o = p.outline
    for (let i = 0; i < o.length; i++) {
      const a = o[i]!
      const b = o[(i + 1) % o.length]!
      points.push({ pt: a, kind: 'endpoint' })
      points.push({ pt: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], kind: 'midpoint' })
      segments.push({ a, b })
    }
  }
  for (const pt of extra) points.push({ pt, kind: 'endpoint' })
  return { points, segments }
}

const PRIORITY: Record<SnapPoint['kind'] | 'intersection', number> = { endpoint: 0, intersection: 1, midpoint: 2, center: 3 }

/** Resolves the cursor to a snapped point. `tol` is in model units. */
export function snapPoint(cursor: V2, index: SnapIndex | null, s: SnapSettings, tol: number): SnapResult {
  let best: { r: SnapResult; score: number } | null = null
  const consider = (r: SnapResult, kind: keyof typeof PRIORITY, d: number) => {
    const score = PRIORITY[kind] * tol * 0.35 + d
    if (!best || score < best.score) best = { r, score }
  }
  if (index) {
    for (const p of index.points) {
      if ((p.kind === 'endpoint' && !s.endpoints) || (p.kind === 'midpoint' && !s.midpoints) || (p.kind === 'center' && !s.centers)) continue
      const d = dist2(p.pt, cursor)
      if (d <= tol) consider({ pt: p.pt, kind: p.kind, ref: p.ref }, p.kind, d)
    }
    if (s.intersections) {
      const near: { a: V2; b: V2 }[] = []
      for (const g of index.segments) {
        if (distToSegment(cursor, g.a, g.b) <= tol * 2) near.push(g)
        if (near.length > 80) break
      }
      for (let i = 0; i < near.length; i++)
        for (let j = i + 1; j < near.length; j++) {
          const x = segmentIntersection(near[i]!.a, near[i]!.b, near[j]!.a, near[j]!.b)
          if (x) {
            const d = dist2(x, cursor)
            if (d <= tol) consider({ pt: x, kind: 'intersection' }, 'intersection', d)
          }
        }
    }
  }
  if (best) return (best as { r: SnapResult }).r
  if (s.grid && s.gridSize > 0) return { pt: [round(cursor[0], s.gridSize), round(cursor[1], s.gridSize)], kind: 'grid' }
  return { pt: cursor, kind: 'none' }
}

/** Constrains `p` to horizontal / vertical from `from` (ortho mode). */
export function orthoFrom(from: V2, p: V2): V2 {
  return Math.abs(p[0] - from[0]) >= Math.abs(p[1] - from[1]) ? [p[0], from[1]] : [from[0], p[1]]
}

/* --------------------------------------------------------------- Picking */
/** Front-most primitive under the point. Filled primitives hit inside, dashed ones on edges. */
export function hitTest(prims: Prim[], p: V2, tol: number, selectable: (prim: Prim) => boolean = () => true): Prim | null {
  for (let i = prims.length - 1; i >= 0; i--) {
    const prim = prims[i]!
    if (!selectable(prim)) continue
    const [x0, y0, x1, y1] = prim.bbox
    if (p[0] < x0 - tol || p[0] > x1 + tol || p[1] < y0 - tol || p[1] > y1 + tol) continue
    const filled = prim.style === 'visible' || prim.style === 'cut'
    if (filled && prim.outline.length > 2 && pointInPolygon(p, prim.outline)) return prim
    const o = prim.outline
    for (let k = 0; k < o.length; k++) if (distToSegment(p, o[k]!, o[(k + 1) % o.length]!) <= tol) return prim
  }
  return null
}

/** Window (fully inside) or crossing (touching) selection. */
export function marquee(prims: Prim[], box: Box2, crossing: boolean, selectable: (prim: Prim) => boolean = () => true): Prim[] {
  return prims.filter((p) => selectable(p) && (crossing ? boxesOverlap(p.bbox, box) : boxInside(p.bbox, box)))
}
