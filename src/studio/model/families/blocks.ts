/**
 * Building blocks shared by the parametric families. Everything here works in the family's local
 * frame (mm, Z up) and only emits parts through a Sink, so the 2D views, 3D, schedules and exports
 * all receive the same geometry.
 */
import { add, dist, mul, norm, sub, toDeg, toRad } from '../math'
import type { FamilyParams, PartCategory, PartShape, Profile, V2, V3 } from '../types'
import type { Reader } from './types'

/* ------------------------------------------------------------ Profiles */
export const PR = {
  rhs: (b: number, d: number, t: number): Profile => ({ shape: 'RHS', b, d, t }),
  shs: (s: number, t: number): Profile => ({ shape: 'RHS', b: s, d: s, t }),
  chs: (d: number, t: number): Profile => ({ shape: 'CHS', d, b: d, t }),
  rod: (d: number): Profile => ({ shape: 'ROD', d, b: d, t: d }),
  /** Flat bar: width is the depth of the section, t its thickness. */
  flat: (width: number, t: number): Profile => ({ shape: 'FLAT', d: width, b: t, t }),
  ang: (s: number, t: number): Profile => ({ shape: 'L', d: s, b: s, t }),
  chan: (d: number, b: number, t: number, tf?: number): Profile => ({ shape: 'C', d, b, t, ...(tf ? { tf } : {}) }),
  ib: (d: number, b: number, t: number, tf: number): Profile => ({ shape: 'I', d, b, t, tf }),
}
const FALLBACK_PROFILE: Profile = PR.shs(50, 3)
export const isProfile = (v: unknown): v is Profile => !!v && typeof v === 'object' && typeof (v as Profile).shape === 'string' && Number.isFinite((v as Profile).d) && Number.isFinite((v as Profile).b) && Number.isFinite((v as Profile).t)

/* --------------------------------------------------------------- Reader */
export function makeReader(params: FamilyParams, defaults: FamilyParams): Reader {
  const get = (k: string) => (params[k] !== undefined ? params[k] : defaults[k])
  const n = (k: string) => {
    const v = get(k)
    if (typeof v === 'number' && Number.isFinite(v)) return v
    const d = defaults[k]
    return typeof d === 'number' ? d : 0
  }
  return {
    raw: params,
    n,
    i: (k) => Math.round(n(k)),
    b: (k) => {
      const v = get(k)
      return typeof v === 'boolean' ? v : defaults[k] === true
    },
    s: (k) => {
      const v = get(k)
      return typeof v === 'string' ? v : typeof defaults[k] === 'string' ? (defaults[k] as string) : ''
    },
    prof: (k) => {
      const v = get(k)
      if (isProfile(v)) return v
      const d = defaults[k]
      return isProfile(d) ? d : FALLBACK_PROFILE
    },
  }
}

/* ----------------------------------------------------------------- Sink */
export interface LocalPart {
  id: string
  label: string
  category: PartCategory
  materialId: string
  shape: PartShape
  meta: Record<string, string | number>
}
export interface EmitOpts {
  cat?: PartCategory
  mat?: string
  roll?: number
  rot?: V3
}
export interface Sink {
  readonly parts: LocalPart[]
  /** Default (frame) material of the assembly. */
  readonly mat: string
  member(id: string, label: string, a: V3, b: V3, profile: Profile, o?: EmitOpts): void
  box(id: string, label: string, center: V3, size: V3, o?: EmitOpts): void
  cyl(id: string, label: string, a: V3, b: V3, radius: number, o?: EmitOpts): void
  prism(id: string, label: string, origin: V3, outline: V2[], height: number, o?: EmitOpts): void
  loft(id: string, label: string, origin: V3, bottom: V2[], top: V2[], height: number, o?: EmitOpts & { wall?: number; open?: boolean }): void
}

export function createSink(category: PartCategory, mat: string): Sink {
  const parts: LocalPart[] = []
  const ids = new Set<string>()
  const uniq = (id: string) => {
    let k = id
    for (let i = 2; ids.has(k); i++) k = `${id}#${i}`
    ids.add(k)
    return k
  }
  const push = (id: string, label: string, shape: PartShape, o: EmitOpts | undefined, meta: LocalPart['meta'] = {}) => parts.push({ id: uniq(id), label, category: o?.cat ?? category, materialId: o?.mat ?? mat, shape, meta })
  const finite = (...v: number[]) => v.every(Number.isFinite)
  return {
    parts,
    mat,
    member(id, label, a, b, profile, o) {
      if (!finite(...a, ...b) || dist(a, b) < 0.5) return
      push(id, label, { type: 'member', start: a, end: b, profile, roll: o?.roll ?? 0 }, o, { length: Math.round(dist(a, b)) })
    },
    box(id, label, center, size, o) {
      if (!finite(...center, ...size) || size.some((v) => !(v > 0.01))) return
      push(id, label, { type: 'box', center, size, rotation: o?.rot ?? [0, 0, 0] }, o)
    },
    cyl(id, label, a, b, radius, o) {
      if (!finite(...a, ...b, radius) || dist(a, b) < 0.5 || !(radius > 0)) return
      push(id, label, { type: 'cylinder', start: a, end: b, radius }, o, { length: Math.round(dist(a, b)) })
    },
    prism(id, label, origin, outline, height, o) {
      if (outline.length < 3 || !(height > 0)) return
      push(id, label, { type: 'prism', origin, rotation: o?.rot ?? [0, 0, 0], outline, height }, o)
    },
    loft(id, label, origin, bottom, top, height, o) {
      if (bottom.length < 3 || bottom.length !== top.length || !(height > 0)) return
      const shape: PartShape = { type: 'loft', origin, rotation: o?.rot ?? [0, 0, 0], bottom, top, height }
      if (o?.wall && o.wall > 0) shape.wall = o.wall
      if (o?.open) shape.open = true
      push(id, label, shape, o)
    },
  }
}

/* ---------------------------------------------------------- Geometry */
export const v3 = (x: number, y: number, z: number): V3 => [x, y, z]
export const up = (p: V3, h: number): V3 => [p[0], p[1], p[2] + h]
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
/** Evenly spaced stations 0…L with spacing no larger than max (at least `min` stations). */
export function stations(L: number, max: number, min = 2): number[] {
  const n = Math.max(min - 1, Math.ceil(L / Math.max(1, max) - 1e-9))
  return Array.from({ length: n + 1 }, (_, i) => (L * i) / n)
}
export const circle = (r: number, n = 32, phase = 0): V2[] => Array.from({ length: n }, (_, i) => [r * Math.cos(phase + (i / n) * Math.PI * 2), r * Math.sin(phase + (i / n) * Math.PI * 2)] as V2)
export const rect = (w: number, d: number): V2[] => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]
/** Yaw (about Z, degrees) of a horizontal direction. */
export const yaw = (d: V3) => toDeg(Math.atan2(d[1], d[0]))
/** Rotation that turns local +X onto direction d (yaw, then pitch). */
export function alongRot(d: V3): V3 {
  const h = Math.hypot(d[0], d[1])
  return [0, -toDeg(Math.atan2(d[2], h)), toDeg(Math.atan2(d[1], d[0]))]
}
/** Euler rotation (three.js XYZ, degrees) for a box whose local X follows a run and stays level across it. */
export function runRot(d: V3): V3 {
  // eulerToM3 is Rx·Ry·Rz; for a yaw-then-pitch run we use Rz(yaw) after Ry(pitch): convert via matrix.
  const h = Math.hypot(d[0], d[1])
  const pitch = Math.atan2(d[2], h)
  const yw = Math.atan2(d[1], d[0])
  const cy = Math.cos(yw), sy = Math.sin(yw), cp = Math.cos(pitch), sp = Math.sin(pitch)
  // M = Rz(yaw) · Ry(-pitch)
  const m = [cy * cp, -sy, cy * sp, sy * cp, cy, sy * sp, -sp, 0, cp]
  const m13 = Math.max(-1, Math.min(1, m[2]!))
  const y = Math.asin(m13)
  const x = Math.abs(m13) < 0.9999999 ? Math.atan2(-m[5]!, m[8]!) : Math.atan2(m[7]!, m[4]!)
  const z = Math.abs(m13) < 0.9999999 ? Math.atan2(-m[1]!, m[0]!) : 0
  const c = (r: number) => Math.round(toDeg(r) * 1e6) / 1e6 || 0
  return [c(x), c(y), c(z)]
}

/* ----------------------------------------------------------- Railings */
export type Infill = 'rails' | 'bars' | 'mesh' | 'glass' | 'sheet' | 'none'
export interface RailingOpts {
  height: number
  postSpacing: number
  midRails: number
  infill: Infill
  barSpacing: number
  toePlate: boolean
  top: Profile
  post: Profile
  rail: Profile
  bar?: Profile
  /** Skip the first or last post (shared with a neighbouring run). */
  skipStart?: boolean
  skipEnd?: boolean
  baseMount?: boolean
  infillMat?: string
  railMat?: string
}
/** Guardrail along a straight run a → b (may be inclined); posts stay vertical. */
export function railingRun(s: Sink, pre: string, a: V3, b: V3, o: RailingOpts) {
  const L = dist([a[0], a[1], 0], [b[0], b[1], 0])
  if (L < 50) return
  const st = stations(L, o.postSpacing)
  const at = (t: number) => lerp3(a, b, t / L)
  const mat = o.railMat
  st.forEach((x, k) => {
    if ((k === 0 && o.skipStart) || (k === st.length - 1 && o.skipEnd)) return
    const p = at(x)
    s.member(`${pre}post${k}`, `post ${k + 1}`, p, up(p, o.height), o.post, { cat: 'handrail', mat })
    if (o.baseMount) s.box(`${pre}bp${k}`, `post base ${k + 1}`, up(p, 4), [120, 120, 8], { cat: 'handrail', mat })
  })
  s.member(`${pre}top`, 'top rail', up(a, o.height), up(b, o.height), o.top, { cat: 'handrail', mat })
  const inclined = Math.abs(b[2] - a[2]) > 1
  const infill: Infill = inclined && (o.infill === 'glass' || o.infill === 'mesh' || o.infill === 'sheet') ? 'bars' : o.infill
  if (infill === 'rails' || infill === 'none') {
    const n = infill === 'none' ? 0 : Math.max(0, Math.round(o.midRails))
    for (let k = 1; k <= n; k++) {
      const h = (o.height * k) / (n + 1)
      s.member(`${pre}mid${k}`, `mid rail ${k}`, up(a, h), up(b, h), o.rail, { cat: 'handrail', mat })
    }
  } else {
    const lo = 100
    const hi = o.height - 60
    s.member(`${pre}btm`, 'bottom rail', up(a, lo), up(b, lo), o.rail, { cat: 'handrail', mat })
    if (infill === 'bars') {
      const bar = o.bar ?? PR.shs(12, 12)
      const n = Math.max(1, Math.round(L / Math.max(60, o.barSpacing)))
      for (let k = 1; k < n; k++) {
        const p = at((L * k) / n)
        s.member(`${pre}bar${k}`, `baluster ${k}`, up(p, lo), up(p, hi), bar, { cat: 'infill', mat })
      }
    } else {
      const d = sub(b, a)
      const rot: V3 = [0, 0, yaw(d)]
      for (let k = 0; k < st.length - 1; k++) {
        const x0 = st[k]! + 40
        const x1 = st[k + 1]! - 40
        if (x1 - x0 < 50) continue
        const c = at((x0 + x1) / 2)
        const t = infill === 'glass' ? 12 : 3
        s.box(`${pre}pan${k + 1}`, `${infill} panel ${k + 1}`, up(c, (lo + hi) / 2), [x1 - x0, t, hi - lo - 40], { cat: 'infill', rot, mat: o.infillMat })
      }
    }
  }
  if (o.toePlate) {
    const d = sub(b, a)
    const c = lerp3(a, b, 0.5)
    s.box(`${pre}toe`, 'toe plate', up(c, 55), [L, 6, 100], { cat: 'handrail', rot: inclined ? runRot(d) : [0, 0, yaw(d)], mat })
  }
}

/* -------------------------------------------------------------- Stairs */
export interface FlightOpts {
  width: number
  risers: number
  riser: number
  going: number
  stringer: Profile
  tread: number
  treadMat: string
  rails: { left: boolean; right: boolean; opts: RailingOpts }
}
/**
 * One stair flight rising along horizontal direction `dir` from `start` (centre of the first riser
 * at floor level). Returns the centre of the top edge, one going past the last tread.
 */
export function stairFlight(s: Sink, pre: string, start: V3, dir: V3, o: FlightOpts) {
  const u = norm([dir[0], dir[1], 0])
  const v: V3 = [-u[1], u[0], 0]
  const n = Math.max(1, Math.round(o.risers))
  const g = o.going
  const r = o.riser
  const run = (n - 1) * g
  const P = (x: number, y: number, z: number): V3 => add(add(start, mul(u, x)), add(mul(v, y), [0, 0, z]))
  const sb = o.stringer.b
  const off = o.width / 2 + sb / 2
  const slope = Math.hypot(g, r)
  const c = (o.stringer.d / 2 + 20) * (slope / g)
  const zAt = (x: number) => r + (x * r) / g - c
  const x0 = Math.max(-g, ((c - r) * g) / r)
  const xTop = run
  for (const [side, sign] of [['L', 1], ['R', -1]] as const) s.member(`${pre}str${side}`, `stringer ${side === 'L' ? 'left' : 'right'}`, P(x0, sign * off, Math.max(0, zAt(x0))), P(xTop, sign * off, zAt(xTop)), o.stringer, { cat: 'stair' })
  for (let k = 1; k < n; k++) s.box(`${pre}t${k}`, `tread ${k}`, P((k - 0.5) * g, 0, k * r - o.tread / 2), [g + 25, o.width, o.tread], { cat: 'stair', mat: o.treadMat, rot: [0, 0, yaw(u)] })
  const railOff = off + sb / 2 + 40
  for (const [on, sign, side] of [[o.rails.left, 1, 'L'], [o.rails.right, -1, 'R']] as const)
    if (on) railingRun(s, `${pre}hr${side}`, P(0, sign * railOff, r), P(run, sign * railOff, n * r), { ...o.rails.opts, toePlate: false })
  return { top: P(run, 0, n * r), run, u, v }
}

/* ------------------------------------------------------------- Ladders */
export interface LadderOpts {
  height: number
  width: number
  rungSpacing: number
  extension: number
  cage: boolean
  cageStart: number
  hoopSpacing: number
  cageDepth: number
  stile: Profile
  rung: Profile
  hoop: Profile
}
/** Vertical ladder at `base` with the climbing side towards +u (cage on that side). */
export function ladder(s: Sink, pre: string, base: V3, u: V3, o: LadderOpts) {
  const v: V3 = [-u[1], u[0], 0]
  const P = (x: number, y: number, z: number): V3 => add(add(base, mul(u, x)), add(mul(v, y), [0, 0, z]))
  const top = o.height + o.extension
  for (const [side, y] of [['L', o.width / 2], ['R', -o.width / 2]] as const) s.member(`${pre}stile${side}`, `stile ${side === 'L' ? 'left' : 'right'}`, P(0, y, 0), P(0, y, top), o.stile, { cat: 'ladder' })
  let k = 0
  for (let z = o.rungSpacing; z <= o.height + 1; z += o.rungSpacing) s.member(`${pre}rung${++k}`, `rung ${k}`, P(0, -o.width / 2, z), P(0, o.width / 2, z), o.rung, { cat: 'ladder' })
  let hoops = 0
  if (o.cage && top - o.cageStart > 300) {
    // Hoops are half-ellipses from stile to stile: depth cageDepth in front of the ladder.
    const hw = o.width / 2 + 60
    const D = o.cageDepth
    const at = (a: number, z: number) => P(D * Math.cos(a), hw * Math.sin(a), z)
    for (let z = o.cageStart; z <= top + 1; z += o.hoopSpacing) {
      hoops++
      for (let i = 0; i < 8; i++) s.member(`${pre}hoop${hoops}s${i}`, `cage hoop ${hoops}`, at(-Math.PI / 2 + (i / 8) * Math.PI, z), at(-Math.PI / 2 + ((i + 1) / 8) * Math.PI, z), o.hoop, { cat: 'ladder' })
    }
    ;[-0.75, -0.35, 0, 0.35, 0.75].forEach((t, i) => s.member(`${pre}strap${i}`, `cage strap ${i + 1}`, at((t * Math.PI) / 2, o.cageStart), at((t * Math.PI) / 2, top), o.hoop, { cat: 'ladder' }))
  }
  return { rungs: k, hoops, top }
}

/* ------------------------------------------------------ Plates and bases */
export function basePlate(s: Sink, pre: string, at: V3, l: number, w: number, t: number, bolts?: { d: number; len: number }) {
  s.box(`${pre}bp`, 'base plate', [at[0], at[1], at[2] + t / 2], [l, w, t], { cat: 'base-plate' })
  if (bolts) {
    const dx = Math.max(15, l / 2 - 40)
    const dy = Math.max(15, w / 2 - 40)
    ;[[-dx, -dy], [dx, -dy], [dx, dy], [-dx, dy]].forEach(([x, y], k) => s.cyl(`${pre}ab${k + 1}`, `anchor bolt ${k + 1}`, [at[0] + x!, at[1] + y!, at[2] + t + 40 - bolts.len], [at[0] + x!, at[1] + y!, at[2] + t + 40], bolts.d / 2, { cat: 'anchor-bolt', mat: 'mat-galv' }))
  }
}

/* -------------------------------------------------------------- Trusses */
export type TrussType = 'pratt' | 'howe' | 'warren' | 'warren-v' | 'fink' | 'scissor' | 'bowstring'
export interface TrussOpts {
  type: TrussType
  span: number
  panels: number
  /** Top and bottom chord heights as functions of x (0…span). */
  top: (x: number) => number
  bottom: (x: number) => number
  chord: Profile
  web: Profile
  endPosts: boolean
}
/** Planar truss in the plane through `origin` spanned by `ux` (span) and Z. Returns node points. */
export function truss(s: Sink, pre: string, origin: V3, ux: V3, o: TrussOpts) {
  const u = norm(ux)
  const P = (x: number, z: number): V3 => add(add(origin, mul(u, x)), [0, 0, z])
  const n = Math.max(2, Math.round(o.panels / 2) * 2)
  const xs = Array.from({ length: n + 1 }, (_, k) => (o.span * k) / n)
  let members = 0
  const m = (id: string, label: string, a: V3, b: V3, p: Profile) => {
    if (dist(a, b) < 1) return
    s.member(`${pre}${id}`, label, a, b, p, { cat: 'truss' })
    members++
  }
  if (o.type === 'fink') {
    const L = o.span
    const apex = P(L / 2, o.top(L / 2))
    m('tc1', 'top chord 1', P(0, o.top(0)), apex, o.chord)
    m('tc2', 'top chord 2', apex, P(L, o.top(L)), o.chord)
    m('bc', 'bottom chord', P(0, o.bottom(0)), P(L, o.bottom(L)), o.chord)
    const b1 = P(L / 3, o.bottom(L / 3))
    const b2 = P((2 * L) / 3, o.bottom((2 * L) / 3))
    m('w1', 'web 1', b1, P(L / 4, o.top(L / 4)), o.web)
    m('w2', 'web 2', b1, apex, o.web)
    m('w3', 'web 3', b2, apex, o.web)
    m('w4', 'web 4', b2, P((3 * L) / 4, o.top((3 * L) / 4)), o.web)
    return { members, nodes: xs.length }
  }
  for (let k = 0; k < n; k++) {
    m(`tc${k + 1}`, `top chord ${k + 1}`, P(xs[k]!, o.top(xs[k]!)), P(xs[k + 1]!, o.top(xs[k + 1]!)), o.chord)
    m(`bc${k + 1}`, `bottom chord ${k + 1}`, P(xs[k]!, o.bottom(xs[k]!)), P(xs[k + 1]!, o.bottom(xs[k + 1]!)), o.chord)
  }
  const T = (k: number) => P(xs[k]!, o.top(xs[k]!))
  const B = (k: number) => P(xs[k]!, o.bottom(xs[k]!))
  const vert = (k: number) => o.top(xs[k]!) - o.bottom(xs[k]!) > 1
  if (o.endPosts) {
    if (vert(0)) m('v0', 'end post', B(0), T(0), o.chord)
    if (vert(n)) m(`v${n}`, 'end post', B(n), T(n), o.chord)
  }
  if (o.type === 'warren') {
    for (let k = 0; k < n; k++) m(`d${k + 1}`, `diagonal ${k + 1}`, k % 2 === 0 ? B(k) : T(k), k % 2 === 0 ? T(k + 1) : B(k + 1), o.web)
    return { members, nodes: xs.length }
  }
  for (let k = 1; k < n; k++) if (vert(k)) m(`v${k}`, `vertical ${k}`, B(k), T(k), o.web)
  for (let k = 0; k < n; k++) {
    const left = k < n / 2
    let a: V3, b: V3
    if (o.type === 'howe') [a, b] = left ? [B(k), T(k + 1)] : [T(k), B(k + 1)]
    else if (o.type === 'warren-v') [a, b] = k % 2 === 0 ? [B(k), T(k + 1)] : [T(k), B(k + 1)]
    else [a, b] = left ? [T(k), B(k + 1)] : [B(k), T(k + 1)]
    m(`d${k + 1}`, `diagonal ${k + 1}`, a, b, o.web)
  }
  return { members, nodes: xs.length }
}

/** Heights for the standard truss outlines. */
export function trussShape(type: TrussType, span: number, depth: number, pitch: number) {
  const rise = (span / 2) * Math.tan(toRad(pitch))
  switch (type) {
    case 'fink':
      return { top: (x: number) => Math.min(x, span - x) * Math.tan(toRad(pitch)), bottom: () => 0, rise }
    case 'scissor':
      return { top: (x: number) => Math.min(x, span - x) * Math.tan(toRad(pitch)), bottom: (x: number) => Math.min(x, span - x) * Math.tan(toRad(pitch / 2)), rise }
    case 'bowstring': {
      const R = (span * span) / 4 / (2 * depth) + depth / 2
      return { top: (x: number) => Math.max(0, Math.sqrt(Math.max(0, R * R - (x - span / 2) ** 2)) - (R - depth)), bottom: () => 0, rise: depth }
    }
    default:
      return { top: () => depth, bottom: () => 0, rise: depth }
  }
}

/* --------------------------------------------------------- Misc helpers */
/** Square or round shell outline with n points (n = 4 for square). */
export const section = (shape: 'round' | 'square', size: number, n = 40): V2[] => (shape === 'square' ? rect(size, size) : circle(size / 2, n))
export const hasDims = (r: Reader, ...keys: string[]) => keys.every((k) => r.n(k) > 0)
export const fmtMm = (mm: number) => (Math.abs(mm) >= 1000 ? `${Math.round(mm / 10) / 100} m` : `${Math.round(mm)} mm`)
