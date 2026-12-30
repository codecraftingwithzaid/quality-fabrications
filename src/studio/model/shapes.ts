import { add, applyM3, cross, dot, eulerToM3, len, mul, norm, sub, toRad } from './math'
import { profileExtents } from './profiles'
import type { Part, PartShape, V2, V3 } from './types'

/** Orthonormal frame of a member: u along the axis, w = section depth, v = section width. */
export function memberBasis(start: V3, end: V3, rollDeg = 0) {
  const axis = sub(end, start)
  const length = len(axis)
  const u = length < 1e-9 ? ([1, 0, 0] as V3) : norm(axis)
  const ref: V3 = Math.abs(u[2]) > 0.999 ? [1, 0, 0] : [0, 0, 1]
  const w0 = norm(sub(ref, mul(u, dot(ref, u))))
  const v0 = cross(w0, u)
  const r = toRad(rollDeg)
  const w = norm(add(mul(w0, Math.cos(r)), mul(v0, Math.sin(r))))
  const v = cross(w, u)
  return { u, v, w, length }
}

/** Corner points of the part's oriented bounding volume (world coordinates). */
export function shapeCorners(shape: PartShape): V3[] {
  switch (shape.type) {
    case 'member': {
      const { v, w } = memberBasis(shape.start, shape.end, shape.roll)
      const [b, d] = profileExtents(shape.profile)
      return obb(shape.start, shape.end, v, w, b / 2, d / 2)
    }
    case 'cylinder': {
      const { v, w } = memberBasis(shape.start, shape.end, 0)
      return obb(shape.start, shape.end, v, w, shape.radius, shape.radius)
    }
    case 'box': {
      const m = eulerToM3(shape.rotation)
      const [sx, sy, sz] = shape.size.map((s) => s / 2) as V3
      const out: V3[] = []
      for (const x of [-sx, sx]) for (const y of [-sy, sy]) for (const z of [-sz, sz]) out.push(add(shape.center, applyM3(m, [x, y, z])))
      return out
    }
    case 'prism': {
      const m = eulerToM3(shape.rotation)
      const out: V3[] = []
      for (const [x, y] of shape.outline) {
        out.push(add(shape.origin, applyM3(m, [x, y, 0])))
        out.push(add(shape.origin, applyM3(m, [x, y, shape.height])))
      }
      return out
    }
    case 'loft': {
      const m = eulerToM3(shape.rotation)
      const out: V3[] = []
      for (const [x, y] of shape.bottom) out.push(add(shape.origin, applyM3(m, [x, y, 0])))
      for (const [x, y] of shape.top) out.push(add(shape.origin, applyM3(m, [x, y, shape.height])))
      return out
    }
  }
}

function obb(a: V3, b: V3, v: V3, w: V3, hv: number, hw: number): V3[] {
  const out: V3[] = []
  for (const p of [a, b]) for (const sv of [-hv, hv]) for (const sw of [-hw, hw]) out.push(add(add(p, mul(v, sv)), mul(w, sw)))
  return out
}

export const partCorners = (p: Part) => shapeCorners(p.shape)

export function shapeCenter(shape: PartShape): V3 {
  switch (shape.type) {
    case 'member':
    case 'cylinder':
      return mul(add(shape.start, shape.end), 0.5)
    case 'box':
      return shape.center
    case 'prism':
    case 'loft': {
      const c = shapeCorners(shape)
      return mul(c.reduce((s, p) => add(s, p), [0, 0, 0] as V3), 1 / c.length)
    }
  }
}

export function boundsOf(points: V3[]): { min: V3; max: V3 } {
  const min: V3 = [Infinity, Infinity, Infinity]
  const max: V3 = [-Infinity, -Infinity, -Infinity]
  for (const p of points)
    for (let i = 0; i < 3; i++) {
      if (p[i]! < min[i]!) min[i] = p[i]!
      if (p[i]! > max[i]!) max[i] = p[i]!
    }
  return { min, max }
}

/** Extrusion axis of a prism or loft in world space. */
export const prismAxis = (shape: Extract<PartShape, { type: 'prism' | 'loft' }>) => applyM3(eulerToM3(shape.rotation), [0, 0, 1])

export const centroid2 = (poly: V2[]): V2 => {
  let x = 0
  let y = 0
  for (const p of poly) {
    x += p[0]
    y += p[1]
  }
  return poly.length ? [x / poly.length, y / poly.length] : [0, 0]
}

/** Moves every edge of a convex polygon inwards by d (shell inner faces). Degenerate polygons are returned unchanged. */
export function insetPolygon(poly: V2[], d: number): V2[] {
  const n = poly.length
  if (n < 3 || d <= 0) return poly.map((p) => [p[0], p[1]] as V2)
  let area = 0
  for (let i = 0; i < n; i++) {
    const a = poly[i]!
    const b = poly[(i + 1) % n]!
    area += a[0] * b[1] - b[0] * a[1]
  }
  if (Math.abs(area) < 1e-6) return poly.map((p) => [p[0], p[1]] as V2)
  const sgn = area > 0 ? 1 : -1
  const c = centroid2(poly)
  return poly.map((p, i) => {
    const prev = poly[(i - 1 + n) % n]!
    const next = poly[(i + 1) % n]!
    const n1 = edgeNormal(prev, p, sgn)
    const n2 = edgeNormal(p, next, sgn)
    const bis: V2 = [n1[0] + n2[0], n1[1] + n2[1]]
    const bl = Math.hypot(bis[0], bis[1])
    if (bl < 1e-9) return [p[0], p[1]] as V2
    const cos = (n1[0] * bis[0] + n1[1] * bis[1]) / bl
    const k = d / Math.max(0.2, cos)
    const q: V2 = [p[0] + (bis[0] / bl) * k, p[1] + (bis[1] / bl) * k]
    // Never cross the centre (small polygons with thick walls).
    const before = Math.hypot(p[0] - c[0], p[1] - c[1])
    const after = Math.hypot(q[0] - c[0], q[1] - c[1])
    return after > before ? ([c[0], c[1]] as V2) : q
  })
}
function edgeNormal(a: V2, b: V2, sgn: number): V2 {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l = Math.hypot(dx, dy) || 1
  // Inward normal: left of the edge for counter-clockwise polygons.
  return [(-dy / l) * sgn, (dx / l) * sgn]
}

/** Characteristic snap points of a part (world coordinates) with their handle names. */
export function shapeHandles(shape: PartShape): { handle: string; p: V3 }[] {
  switch (shape.type) {
    case 'member':
    case 'cylinder':
      return [
        { handle: 'start', p: shape.start },
        { handle: 'end', p: shape.end },
        { handle: 'mid', p: mul(add(shape.start, shape.end), 0.5) },
      ]
    case 'box':
      return [{ handle: 'center', p: shape.center }, ...shapeCorners(shape).map((p, i) => ({ handle: `c${i}`, p }))]
    case 'prism': {
      const m = eulerToM3(shape.rotation)
      return shape.outline.map(([x, y], i) => ({ handle: `v${i}`, p: add(shape.origin, applyM3(m, [x, y, 0])) }))
    }
    case 'loft': {
      const m = eulerToM3(shape.rotation)
      const P = ([x, y]: V2, z: number) => add(shape.origin, applyM3(m, [x, y, z]))
      return [
        { handle: 'bc', p: P(centroid2(shape.bottom), 0) },
        { handle: 'tc', p: P(centroid2(shape.top), shape.height) },
        ...shape.bottom.map((q, i) => ({ handle: `b${i}`, p: P(q, 0) })),
        ...shape.top.map((q, i) => ({ handle: `t${i}`, p: P(q, shape.height) })),
      ]
    }
  }
}
