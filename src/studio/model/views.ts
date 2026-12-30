import { add, add2, applyM3, bbox2, dot, eulerToM3, hull, mul, mul2, norm2, perp2, sub2, type Box2 } from './math'
import { isRound, profileHole, profileOutline } from './profiles'
import { insetPolygon, memberBasis, prismAxis, shapeCorners } from './shapes'
import type { DesignModel, Generated, Part, PartCategory, ProjectionKey, V2, V3, ViewKey } from './types'

/** Orthographic view bases: r = screen right, up = screen up, n = towards the viewer. */
const S2 = Math.SQRT1_2
export const BASIS: Record<ProjectionKey, { r: V3; up: V3; n: V3 }> = {
  floor: { r: [0, 1, 0], up: [-1, 0, 0], n: [0, 0, 1] },
  top: { r: [0, 1, 0], up: [-1, 0, 0], n: [0, 0, 1] },
  front: { r: [1, 0, 0], up: [0, 0, 1], n: [0, -1, 0] },
  rear: { r: [-1, 0, 0], up: [0, 0, 1], n: [0, 1, 0] },
  left: { r: [0, -1, 0], up: [0, 0, 1], n: [-1, 0, 0] },
  right: { r: [0, 1, 0], up: [0, 0, 1], n: [1, 0, 0] },
  section: { r: [1, 0, 0], up: [0, 0, 1], n: [0, -1, 0] },
  iso: { r: [S2, -S2, 0], up: [1 / Math.sqrt(6), 1 / Math.sqrt(6), 2 / Math.sqrt(6)], n: [-1 / Math.sqrt(3), -1 / Math.sqrt(3), 1 / Math.sqrt(3)] },
}

export const VIEW_LABELS: Record<ViewKey, string> = {
  floor: 'Floor plan',
  top: 'Top view',
  front: 'Front elevation',
  rear: 'Rear elevation',
  left: 'Left elevation',
  right: 'Right elevation',
  section: 'Section A-A',
  detail: 'Detail D1',
}
export const VIEW_SHORT: Record<ViewKey, string> = { floor: 'Plan', top: 'Top', front: 'Front', rear: 'Rear', left: 'Left', right: 'Right', section: 'Section', detail: 'Detail' }

/** Model axis shown along screen u (right) and v (up) for each view. */
export const VIEW_AXES: Record<ProjectionKey, [string, string]> = {
  floor: ['Y', '−X'], top: ['Y', '−X'], front: ['X', 'Z'], rear: ['−X', 'Z'], left: ['−Y', 'Z'], right: ['Y', 'Z'], section: ['X', 'Z'], iso: ['', ''],
}

export const projectionOf = (view: ViewKey, model: Pick<DesignModel, 'views'>): ProjectionKey => (view === 'detail' ? model.views.detail.parent : view)
export const proj = (pk: ProjectionKey, p: V3): V2 => {
  const b = BASIS[pk]
  return [dot(p, b.r), dot(p, b.up)]
}
export const depthOf = (pk: ProjectionKey, p: V3) => dot(p, BASIS[pk].n)
export function unproj(pk: ProjectionKey, uv: V2, d: number): V3 {
  const b = BASIS[pk]
  return add(add(mul(b.r, uv[0]), mul(b.up, uv[1])), mul(b.n, d))
}
export const isPlanView = (pk: ProjectionKey) => pk === 'floor' || pk === 'top'

/** Depth (along n) of the plane new geometry is drawn on in a view. */
export function workPlane(view: ViewKey, model: DesignModel): number {
  const pk = projectionOf(view, model)
  const s = model.structure
  switch (pk) {
    case 'floor':
    case 'top':
      return model.setup.workElevation
    case 'front':
      return 0
    case 'rear':
      return s?.length ?? 0
    case 'left':
      return 0
    case 'right':
      return s?.width ?? 0
    case 'section':
      return -model.views.sectionY
    case 'iso':
      return 0
  }
}

/* ------------------------------------------------------------ Primitives */
export type PrimStyle = 'visible' | 'cut' | 'overhead' | 'hidden'
export interface Prim {
  id: string
  /** Selection id: element id for element parts, part id for generated parts. */
  sel: string
  category: PartCategory
  layerId: string
  materialId: string
  colour?: string
  depth: number
  style: PrimStyle
  locked: boolean
  outline: V2[]
  lines: V2[][]
  circle?: { c: V2; r: number }
  hole?: V2[]
  bbox: Box2
}

const CIRCLE_N = 24
const circlePts = (c: V2, r: number): V2[] => Array.from({ length: CIRCLE_N }, (_, i) => [c[0] + r * Math.cos((i / CIRCLE_N) * Math.PI * 2), c[1] + r * Math.sin((i / CIRCLE_N) * Math.PI * 2)] as V2)

/** Projects one part into a view (no filtering). */
export function partToPrim(part: Part, pk: ProjectionKey): Prim {
  const b = BASIS[pk]
  const P = (p: V3) => proj(pk, p)
  const corners = shapeCorners(part.shape)
  const depths = corners.map((c) => dot(c, b.n))
  const depth = (Math.min(...depths) + Math.max(...depths)) / 2
  let outline: V2[] = []
  const lines: V2[][] = []
  let circle: Prim['circle']
  let hole: V2[] | undefined
  const s = part.shape
  const roundSide = (a: V3, e: V3, r: number) => {
    const pa = P(a)
    const pe = P(e)
    const d = norm2(sub2(pe, pa))
    const pp = mul2(perp2(d[0] === 0 && d[1] === 0 ? [1, 0] : d), r)
    return [add2(pa, pp), add2(pe, pp), sub2(pe, pp), sub2(pa, pp)]
  }
  if (s.type === 'member' || s.type === 'cylinder') {
    const roll = s.type === 'member' ? s.roll : 0
    const { u, v, w } = memberBasis(s.start, s.end, roll)
    const along = Math.abs(dot(u, b.n))
    const round = s.type === 'cylinder' || isRound(s.profile)
    const r = s.type === 'cylinder' ? s.radius : s.profile.d / 2
    if (along > 0.995) {
      const near = dot(s.start, b.n) > dot(s.end, b.n) ? s.start : s.end
      if (round) {
        const c = P(near)
        circle = { c, r }
        outline = circlePts(c, r)
        if (s.type === 'member' && s.profile.shape === 'CHS' && s.profile.t < r) hole = circlePts(c, r - s.profile.t)
      } else if (s.type === 'member') {
        const map = ([pv, pw]: V2) => P(add(near, add(mul(v, pv), mul(w, pw))))
        outline = profileOutline(s.profile).map(map)
        const h = profileHole(s.profile)
        if (h) hole = h.map(map)
      }
    } else if (round) {
      outline = roundSide(s.start, s.end, r)
    } else {
      outline = hull(corners.map(P))
      if (s.type === 'member' && (s.profile.shape === 'I' || s.profile.shape === 'C' || s.profile.shape === 'Z') && along < 0.05 && Math.abs(dot(w, b.n)) < 0.05) {
        const off = s.profile.d / 2 - (s.profile.tf ?? s.profile.t)
        for (const k of [1, -1]) lines.push([P(add(s.start, mul(w, k * off))), P(add(s.end, mul(w, k * off)))])
      }
    }
  } else if (s.type === 'loft') {
    const m = eulerToM3(s.rotation)
    const ring = (poly: V2[], z: number) => poly.map(([x, y]) => P(add(s.origin, applyM3(m, [x, y, z]))))
    const bottom = ring(s.bottom, 0)
    const top = ring(s.top, s.height)
    outline = hull([...bottom, ...top])
    if (Math.abs(dot(prismAxis(s), b.n)) > 0.995) lines.push([...bottom, bottom[0]!], [...top, top[0]!])
  } else if (s.type === 'prism') {
    const ax = prismAxis(s)
    if (Math.abs(dot(ax, b.n)) > 0.995) {
      const m = eulerToM3(s.rotation)
      const top = dot(ax, b.n) > 0 ? s.height : 0
      outline = s.outline.map(([x, y]) => P(add(s.origin, applyM3(m, [x, y, top]))))
    } else outline = hull(corners.map(P))
  } else {
    outline = hull(corners.map(P))
  }
  const all = hole ? outline.concat(hole) : outline
  return {
    id: part.id,
    sel: part.elementId ?? part.id,
    category: part.category,
    layerId: part.layerId,
    materialId: part.materialId,
    colour: part.colour,
    depth,
    style: 'visible',
    locked: part.locked,
    outline,
    lines,
    circle,
    hole,
    bbox: bbox2(all.length ? all : [[0, 0]]),
  }
}

const OVERHEAD = new Set<PartCategory>(['roof-sheet', 'skylight', 'gutter'])

/**
 * True section of a hollow round member or a shell loft cut by the plane y = sy (section view
 * coordinates). Returns the cut wall areas, or null when the part is not a shell parallel to the plane.
 */
export function shellSection(part: Part, sy: number): V2[][] | null {
  const s = part.shape
  const P = (p: V3): V2 => [p[0], p[2]]
  if (s.type === 'member') {
    if (s.profile.shape !== 'CHS' || s.profile.t * 2 >= s.profile.d) return null
    const u = sub3(s.end, s.start)
    const L = Math.hypot(u[0], u[1], u[2])
    if (L < 1 || Math.abs(u[1] / L) > 0.05) return null
    const e = Math.abs(sy - (s.start[1] + s.end[1]) / 2)
    const ro = s.profile.d / 2
    const ri = ro - s.profile.t
    if (e >= ro) return null
    const wo = Math.sqrt(ro * ro - e * e)
    const wi = e < ri ? Math.sqrt(ri * ri - e * e) : 0
    const q: V3 = [u[2] / L, 0, -u[0] / L]
    const off = (p: V3, k: number): V2 => P([p[0] + q[0] * k, p[1], p[2] + q[2] * k])
    if (wi <= 0) return [[off(s.start, -wo), off(s.end, -wo), off(s.end, wo), off(s.start, wo)]]
    return [
      [off(s.start, wi), off(s.end, wi), off(s.end, wo), off(s.start, wo)],
      [off(s.start, -wo), off(s.end, -wo), off(s.end, -wi), off(s.start, -wi)],
    ]
  }
  if (s.type !== 'loft' || !s.wall || s.wall <= 0) return null
  const m = eulerToM3(s.rotation)
  const ax = applyM3(m, [0, 0, 1])
  if (Math.abs(ax[1]) > 0.05) return null
  const q: V3 = [ax[2], 0, -ax[0]]
  const K = 12
  const chord = (poly: V2[], z: number): [V3, V3] | null => {
    const w = poly.map(([x, y]) => add(s.origin, applyM3(m, [x, y, z])))
    const hits: V3[] = []
    for (let i = 0; i < w.length; i++) {
      const a = w[i]!
      const b = w[(i + 1) % w.length]!
      if ((a[1] - sy) * (b[1] - sy) > 0 || Math.abs(b[1] - a[1]) < 1e-9) continue
      const t = (sy - a[1]) / (b[1] - a[1])
      hits.push([a[0] + (b[0] - a[0]) * t, sy, a[2] + (b[2] - a[2]) * t])
    }
    if (hits.length < 2) return null
    hits.sort((p1, p2) => dot(p1, q) - dot(p2, q))
    return [hits[0]!, hits[hits.length - 1]!]
  }
  const outer: [V3, V3][] = []
  const inner: ([V3, V3] | null)[] = []
  for (let k = 0; k <= K; k++) {
    const t = k / K
    const poly = s.bottom.map((p, i) => [p[0] + (s.top[i]![0] - p[0]) * t, p[1] + (s.top[i]![1] - p[1]) * t] as V2)
    const o = chord(poly, s.height * t)
    if (!o) return null
    outer.push(o)
    inner.push(chord(insetPolygon(poly, s.wall), s.height * t))
  }
  if (inner.some((c) => !c)) return [[...outer.map((c) => P(c[0])), ...outer.map((c) => P(c[1])).reverse()]]
  const inn = inner as [V3, V3][]
  return [
    [...outer.map((c) => P(c[0])), ...inn.map((c) => P(c[0])).reverse()],
    [...inn.map((c) => P(c[1])), ...outer.map((c) => P(c[1])).reverse()],
  ]
}
const sub3 = (a: V3, b: V3): V3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]]

export interface ViewOptions {
  hiddenLayers?: Set<string>
}

/** All primitives of a view, sorted for painter's rendering (far first, dashed overlays last). */
export function projectView(gen: Generated, model: DesignModel, view: ViewKey, opts: ViewOptions = {}): Prim[] {
  const pk = projectionOf(view, model)
  const out: Prim[] = []
  const overlays: Prim[] = []
  const cut = model.views.floorCut
  const sy = model.views.sectionY
  const beyond = sy + (gen.key?.bay ?? 6000)
  for (const part of gen.parts) {
    if (part.hidden || opts.hiddenLayers?.has(part.layerId)) continue
    const corners = shapeCorners(part.shape)
    let zmin = Infinity, zmax = -Infinity, ymin = Infinity, ymax = -Infinity
    for (const c of corners) {
      if (c[2] < zmin) zmin = c[2]
      if (c[2] > zmax) zmax = c[2]
      if (c[1] < ymin) ymin = c[1]
      if (c[1] > ymax) ymax = c[1]
    }
    let style: PrimStyle = 'visible'
    if (pk === 'floor') {
      if (zmax <= 1) style = 'hidden'
      else if (zmin > cut) {
        if (!OVERHEAD.has(part.category)) continue
        style = 'overhead'
      } else if (zmin <= cut && zmax >= cut) style = 'cut'
    } else if (pk === 'top') {
      if (zmax < 0) continue
    } else if (pk === 'section') {
      if (ymax < sy - 0.5 || ymin > beyond) continue
      if (ymin <= sy && ymax >= sy) style = 'cut'
      else if (zmax < 0) style = 'hidden'
    } else if (zmax <= 1) style = 'hidden'
    const prim = partToPrim(part, pk)
    prim.style = style
    if (style === 'cut' && pk === 'section' && part.category === 'shell') {
      const cuts = shellSection(part, sy)
      if (cuts) {
        cuts.forEach((outline, i) => out.push({ ...prim, id: `${part.id}~${i}`, outline, lines: [], circle: undefined, hole: undefined, bbox: bbox2(outline) }))
        continue
      }
    }
    if (style === 'overhead' || style === 'hidden') overlays.push(prim)
    else out.push(prim)
  }
  out.sort((a, b) => a.depth - b.depth)
  return out.concat(overlays)
}

/** Every visible part in any projection (used for isometric illustrations), painter-sorted. */
export function projectAll(gen: Generated, pk: ProjectionKey, opts: ViewOptions & { belowGround?: boolean } = {}): Prim[] {
  const out: Prim[] = []
  for (const part of gen.parts) {
    if (part.hidden || opts.hiddenLayers?.has(part.layerId)) continue
    if (!opts.belowGround && shapeCorners(part.shape).every((c) => c[2] < 0)) continue
    out.push(partToPrim(part, pk))
  }
  return out.sort((a, b) => a.depth - b.depth)
}

/* ------------------------------------------------------------ Grid lines */
export interface ViewGridLine {
  label: string
  a: V2
  b: V2
  bubble: V2
}
/** Structural grid lines (A, B / 1…n) as they appear in a view. */
export function viewGrids(gen: Generated, model: DesignModel, view: ViewKey, ext: number): ViewGridLine[] {
  const s = model.structure
  if (s ? !gen.key : !gen.grids.x.length && !gen.grids.y.length) return []
  const pk = projectionOf(view, model)
  const top = gen.key?.ridge ?? gen.bounds.max[2]
  const [x0, x1] = s ? [0, s.width] : [gen.bounds.min[0], gen.bounds.max[0]]
  const [y0, y1] = s ? [0, s.length] : [gen.bounds.min[1], gen.bounds.max[1]]
  const out: ViewGridLine[] = []
  const P = (p: V3) => proj(pk, p)
  if (pk === 'floor' || pk === 'top') {
    for (const g of gen.grids.x) {
      const a = P([g.pos, y0 - ext, 0])
      const b = P([g.pos, y1 + ext, 0])
      out.push({ label: g.label, a, b, bubble: P([g.pos, y0 - ext - ext * 0.35, 0]) })
    }
    for (const g of gen.grids.y) {
      const a = P([x0 - ext, g.pos, 0])
      const b = P([x1 + ext, g.pos, 0])
      out.push({ label: g.label, a, b, bubble: P([x0 - ext - ext * 0.35, g.pos, 0]) })
    }
  } else if (pk === 'front' || pk === 'rear' || pk === 'section') {
    for (const g of gen.grids.x) out.push({ label: g.label, a: P([g.pos, 0, -ext]), b: P([g.pos, 0, top + ext * 0.4]), bubble: P([g.pos, 0, -ext - ext * 0.35]) })
  } else if (pk === 'left' || pk === 'right') {
    for (const g of gen.grids.y) out.push({ label: g.label, a: P([0, g.pos, -ext]), b: P([0, g.pos, top + ext * 0.4]), bubble: P([0, g.pos, -ext - ext * 0.35]) })
  }
  return out
}

/** 2D bounds of the visible model in a view. */
export function viewBounds(prims: Prim[]): Box2 | null {
  if (!prims.length) return null
  let box = prims[0]!.bbox
  for (const p of prims) box = [Math.min(box[0], p.bbox[0]), Math.min(box[1], p.bbox[1]), Math.max(box[2], p.bbox[2]), Math.max(box[3], p.bbox[3])]
  return box
}
