import type { V2, V3 } from './types'

/* -------------------------------------------------------------- Vectors */
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const dist = (a: V3, b: V3) => len(sub(a, b))
export const norm = (a: V3): V3 => {
  const l = len(a)
  return l < 1e-12 ? [0, 0, 0] : [a[0] / l, a[1] / l, a[2] / l]
}
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const mid3 = (a: V3, b: V3): V3 => lerp3(a, b, 0.5)

export const add2 = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]]
export const sub2 = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]]
export const mul2 = (a: V2, s: number): V2 => [a[0] * s, a[1] * s]
export const dot2 = (a: V2, b: V2) => a[0] * b[0] + a[1] * b[1]
export const cross2 = (a: V2, b: V2) => a[0] * b[1] - a[1] * b[0]
export const len2 = (a: V2) => Math.hypot(a[0], a[1])
export const dist2 = (a: V2, b: V2) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const norm2 = (a: V2): V2 => {
  const l = len2(a)
  return l < 1e-12 ? [0, 0] : [a[0] / l, a[1] / l]
}
export const perp2 = (a: V2): V2 => [-a[1], a[0]]
export const lerp2 = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
export const rot2 = (p: V2, angle: number, c: V2 = [0, 0]): V2 => {
  const s = Math.sin(angle)
  const k = Math.cos(angle)
  const x = p[0] - c[0]
  const y = p[1] - c[1]
  return [c[0] + x * k - y * s, c[1] + x * s + y * k]
}

export const DEG = Math.PI / 180
export const toRad = (deg: number) => deg * DEG
export const toDeg = (rad: number) => rad / DEG
export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
export const round = (n: number, step = 1) => Math.round(n / step) * step
export const approx = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps

/* ------------------------------------------------------------- Matrices */
/** Row-major 3×3. */
export type M3 = [number, number, number, number, number, number, number, number, number]
export const IDENTITY: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]
export function mulM3(a: M3, b: M3): M3 {
  const r = new Array(9).fill(0) as M3
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3]! * b[j]! + a[i * 3 + 1]! * b[3 + j]! + a[i * 3 + 2]! * b[6 + j]!
  return r
}
export const applyM3 = (m: M3, p: V3): V3 => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]]
/** Euler XYZ in degrees, same convention as three.js (M = Rx · Ry · Rz). */
export function eulerToM3(r: V3): M3 {
  const [a, b, c] = [toRad(r[0]), toRad(r[1]), toRad(r[2])]
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c)
  const rx: M3 = [1, 0, 0, 0, ca, -sa, 0, sa, ca]
  const ry: M3 = [cb, 0, sb, 0, 1, 0, -sb, 0, cb]
  const rz: M3 = [cc, -sc, 0, sc, cc, 0, 0, 0, 1]
  return mulM3(mulM3(rx, ry), rz)
}
export function m3ToEuler(m: M3): V3 {
  const m13 = clamp(m[2], -1, 1)
  const y = Math.asin(m13)
  let x: number
  let z: number
  if (Math.abs(m13) < 0.9999999) {
    x = Math.atan2(-m[5], m[8])
    z = Math.atan2(-m[1], m[0])
  } else {
    x = Math.atan2(m[7], m[4])
    z = 0
  }
  const clean = (v: number) => {
    const d = toDeg(v)
    const r = Math.round(d * 1e6) / 1e6
    return Object.is(r, -0) ? 0 : r
  }
  return [clean(x), clean(y), clean(z)]
}
/** Rotation of `angle` radians about unit axis `n` (Rodrigues). */
export function axisAngleM3(n: V3, angle: number): M3 {
  const [x, y, z] = norm(n)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const t = 1 - c
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]
}
export const rotateAbout = (p: V3, pivot: V3, m: M3): V3 => add(pivot, applyM3(m, sub(p, pivot)))

/* --------------------------------------------------------- 2D geometry */
export type Box2 = [number, number, number, number]
export function bbox2(pts: V2[]): Box2 {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [x, y] of pts) {
    if (x < x0) x0 = x
    if (y < y0) y0 = y
    if (x > x1) x1 = x
    if (y > y1) y1 = y
  }
  return [x0, y0, x1, y1]
}
export const boxesOverlap = (a: Box2, b: Box2, pad = 0) => a[0] - pad <= b[2] && b[0] - pad <= a[2] && a[1] - pad <= b[3] && b[1] - pad <= a[3]
export const boxInside = (inner: Box2, outer: Box2) => inner[0] >= outer[0] && inner[1] >= outer[1] && inner[2] <= outer[2] && inner[3] <= outer[3]
export const unionBox = (a: Box2, b: Box2): Box2 => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]

/** Convex hull, counter-clockwise (monotone chain). */
export function hull(points: V2[]): V2[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (pts.length < 3) return pts
  const lower: V2[] = []
  for (const p of pts) {
    while (lower.length >= 2 && cross2(sub2(lower[lower.length - 1]!, lower[lower.length - 2]!), sub2(p, lower[lower.length - 2]!)) <= 1e-9) lower.pop()
    lower.push(p)
  }
  const upper: V2[] = []
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!
    while (upper.length >= 2 && cross2(sub2(upper[upper.length - 1]!, upper[upper.length - 2]!), sub2(p, upper[upper.length - 2]!)) <= 1e-9) upper.pop()
    upper.push(p)
  }
  upper.pop()
  lower.pop()
  return lower.concat(upper)
}

export function polygonArea(pts: V2[]) {
  let a = 0
  for (let i = 0; i < pts.length; i++) a += cross2(pts[i]!, pts[(i + 1) % pts.length]!)
  return a / 2
}

export function pointInPolygon(p: V2, poly: V2[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!
    const [xj, yj] = poly[j]!
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi + 1e-300) + xi) inside = !inside
  }
  return inside
}

export function distToSegment(p: V2, a: V2, b: V2) {
  const ab = sub2(b, a)
  const l2 = dot2(ab, ab)
  const t = l2 < 1e-12 ? 0 : clamp(dot2(sub2(p, a), ab) / l2, 0, 1)
  return dist2(p, add2(a, mul2(ab, t)))
}

/** Intersection point of segments ab and cd, or null. */
export function segmentIntersection(a: V2, b: V2, c: V2, d: V2): V2 | null {
  const r = sub2(b, a)
  const s = sub2(d, c)
  const den = cross2(r, s)
  if (Math.abs(den) < 1e-9) return null
  const t = cross2(sub2(c, a), s) / den
  const u = cross2(sub2(c, a), r) / den
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return null
  return add2(a, mul2(r, t))
}

/** Signed polygon is clockwise? Returns the polygon counter-clockwise. */
export const ccw = (pts: V2[]) => (polygonArea(pts) < 0 ? [...pts].reverse() : pts)

/** Points along a circular arc (angles in degrees, counter-clockwise from start to end). */
export function arcPoints(c: V2, r: number, startDeg: number, endDeg: number, segments: number): V2[] {
  let sweep = endDeg - startDeg
  while (sweep <= 0) sweep += 360
  const n = Math.max(2, Math.ceil(segments * (sweep / 360)) || 2)
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = toRad(startDeg + (sweep * i) / n)
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as V2
  })
}

/** Circle through three points, or null when collinear. */
export function circleFrom3(a: V2, b: V2, c: V2): { c: V2; r: number } | null {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]))
  if (Math.abs(d) < 1e-9) return null
  const a2 = a[0] ** 2 + a[1] ** 2
  const b2 = b[0] ** 2 + b[1] ** 2
  const c2 = c[0] ** 2 + c[1] ** 2
  const ux = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d
  const uy = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d
  return { c: [ux, uy], r: dist2(a, [ux, uy]) }
}

/** Subtracts intervals from [a, b]; returns the remaining pieces longer than `min`. */
export function subtractIntervals(a: number, b: number, cuts: [number, number][], min = 1): [number, number][] {
  let pieces: [number, number][] = [[a, b]]
  for (const [c0, c1] of cuts) {
    const next: [number, number][] = []
    for (const [p0, p1] of pieces) {
      if (c1 <= p0 || c0 >= p1) {
        next.push([p0, p1])
        continue
      }
      if (c0 > p0) next.push([p0, c0])
      if (c1 < p1) next.push([c1, p1])
    }
    pieces = next
  }
  return pieces.filter(([p0, p1]) => p1 - p0 >= min)
}

/** Stable short hash for cache keys. */
export function hashString(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}
