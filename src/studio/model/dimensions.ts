import { dist2, dot2, norm2, perp2, sub2, toRad } from './math'
import { shapeHandles } from './shapes'
import { BASIS, proj, projectionOf } from './views'
import type { Anchor, DesignModel, Generated, Issue, Part, ProjectionKey, V2, V3, ViewKey } from './types'

/**
 * Dimension geometry in view coordinates. Values are always measured from model geometry:
 * auto dimensions come from the generated structure, user dimensions resolve their anchors
 * against the current parts every time they are drawn.
 */
export type DimGeom =
  | { kind: 'linear'; id: string; p1: V2; p2: V2; dir: V2; offset: number; value: number; auto: boolean; dangling?: boolean }
  | { kind: 'angular'; id: string; c: V2; a1: number; a2: number; r: number; value: number; auto: boolean; dangling?: boolean }
  | { kind: 'radial'; id: string; c: V2; r: number; angle: number; mode: 'radius' | 'diameter'; value: number; auto: boolean; dangling?: boolean }

/** Measured value of a linear dimension along `dir`. */
export const linearValue = (p1: V2, p2: V2, dir: V2) => Math.abs(dot2(sub2(p2, p1), dir))

/** End points of the dimension line for rendering. */
export function linearLine(d: Extract<DimGeom, { kind: 'linear' }>) {
  const n = perp2(d.dir)
  const d1: V2 = [d.p1[0] + n[0] * d.offset, d.p1[1] + n[1] * d.offset]
  const k = d.offset - dot2(sub2(d.p2, d.p1), n)
  const d2: V2 = [d.p2[0] + n[0] * k, d.p2[1] + n[1] * k]
  return { d1, d2, n }
}

const H: V2 = [1, 0]
const V: V2 = [0, 1]

/** Automatic dimensions of a view: shed dimensions, plus measured hints from parametric assemblies. */
export function autoDims(gen: Generated, model: DesignModel, view: ViewKey): DimGeom[] {
  if (!model.views.autoDims) return []
  const shed = shedDims(gen, model, view)
  return gen.assemblies ? [...shed, ...assemblyDims(gen, model, view)] : shed
}

/**
 * Overall extents (designs without a shed) and the dimension hints each family emits. Hints are
 * pairs of model points, so the values are always measured from the generated geometry.
 */
function assemblyDims(gen: Generated, model: DesignModel, view: ViewKey): DimGeom[] {
  const pk = projectionOf(view, model)
  const P = (p: V3) => proj(pk, p)
  const nrm = BASIS[pk].n
  const step = Math.max(300, model.setup.scale * 8)
  const out: DimGeom[] = []
  const { min, max } = gen.bounds
  const box = [min[0], max[0]].flatMap((x) => [min[1], max[1]].flatMap((y) => [min[2], max[2]].map((z) => P([x, y, z]))))
  const u0 = Math.min(...box.map((p) => p[0]))
  const u1 = Math.max(...box.map((p) => p[0]))
  const v0 = Math.min(...box.map((p) => p[1]))
  const v1 = Math.max(...box.map((p) => p[1]))
  const cu = (u0 + u1) / 2
  const cv = (v0 + v1) / 2
  let n = 0
  const push = (p1: V2, p2: V2, dir: V2, offset: number) => {
    const value = linearValue(p1, p2, dir)
    if (value > 0.5 && !out.some((d) => d.kind === 'linear' && Math.abs(d.value - value) < 1 && d.dir[0] === dir[0] && d.dir[1] === dir[1] && Math.abs(d.offset - offset) < step)) out.push({ kind: 'linear', id: `auto:${view}:a${n++}`, p1, p2, dir, offset, value, auto: true })
  }
  if (!model.structure && gen.parts.some((p) => !p.hidden)) {
    push([u0, v0], [u1, v0], H, -step * 2.6)
    push([u0, v0], [u0, v1], V, step * 2.6)
  }
  for (const info of Object.values(gen.assemblies ?? {}))
    for (const h of info.dims) {
      const d: V3 = [h.b[0] - h.a[0], h.b[1] - h.a[1], h.b[2] - h.a[2]]
      const L = Math.hypot(d[0], d[1], d[2])
      if (L < 1 || Math.abs(d[0] * nrm[0] + d[1] * nrm[1] + d[2] * nrm[2]) / L > 0.05) continue
      const p1 = P(h.a)
      const p2 = P(h.b)
      const dv = sub2(p2, p1)
      const l2 = Math.hypot(dv[0], dv[1])
      if (l2 < 1) continue
      const k = step * (1.6 + 0.9 * h.level)
      if (Math.abs(dv[1]) < l2 * 0.01) push(p1, p2, H, (p1[1] > cv ? 1 : -1) * k)
      else if (Math.abs(dv[0]) < l2 * 0.01) push(p1, p2, V, (p1[0] > cu ? -1 : 1) * k)
      else push(p1, p2, norm2(dv), h.side * k)
    }
  return out
}

/** Overall, bay, span, eave, ridge and pitch dimensions of the shed for a view (unchanged). */
function shedDims(gen: Generated, model: DesignModel, view: ViewKey): DimGeom[] {
  const s = model.structure
  const k = gen.key
  if (!s || !k) return []
  const pk = projectionOf(view, model)
  const P = (p: V3) => proj(pk, p)
  const step = Math.max(300, model.setup.scale * 8)
  const out: DimGeom[] = []
  let n = 0
  const lin = (p1: V2, p2: V2, dir: V2, offset: number) => {
    const value = linearValue(p1, p2, dir)
    if (value > 0.5) out.push({ kind: 'linear', id: `auto:${view}:${n++}`, p1, p2, dir, offset, value, auto: true })
  }
  const ys = gen.grids.y.map((g) => g.pos)
  const W = s.width
  const L = s.length
  if (pk === 'floor' || pk === 'top') {
    for (let i = 0; i < ys.length - 1; i++) lin(P([0, ys[i]!, 0]), P([0, ys[i + 1]!, 0]), H, step * 1.6)
    lin(P([0, 0, 0]), P([0, L, 0]), H, step * 2.6)
    lin(P([0, 0, 0]), P([W, 0, 0]), V, step * 1.6)
    return out
  }
  if (pk === 'front' || pk === 'rear' || pk === 'section') {
    const a = P([0, 0, 0])
    const b = P([W, 0, 0])
    const leftX = a[0] < b[0] ? 0 : W
    const rightX = leftX === 0 ? W : 0
    lin(P([leftX, 0, 0]), P([rightX, 0, 0]), H, -step * 1.6)
    const eaveL = k.columnHeights[leftX === 0 ? 0 : 1]
    lin(P([leftX, 0, 0]), P([leftX, 0, eaveL]), V, step * 1.6)
    const ridgeX = s.roof.type === 'mono' ? W : W / 2
    if (k.ridge - Math.min(...k.columnHeights) > 1) lin(P([rightX, 0, 0]), P([ridgeX, 0, k.ridge]), V, -step * 1.6)
    if ((s.roof.type === 'gable' || s.roof.type === 'mono') && s.roof.pitch > 0.05) {
      const c = P([0, 0, k.columnHeights[0] + (s.frame.system === 'truss' ? s.frame.trussDepth : 0)])
      const dirSign = P([1, 0, 0])[0] > P([0, 0, 0])[0] ? 1 : -1
      const a1 = dirSign > 0 ? 0 : Math.PI
      const a2 = dirSign > 0 ? toRad(s.roof.pitch) : Math.PI - toRad(s.roof.pitch)
      out.push({ kind: 'angular', id: `auto:${view}:pitch`, c, a1: Math.min(a1, a2), a2: Math.max(a1, a2), r: step * 3, value: s.roof.pitch, auto: true })
    }
    const wall = pk === 'section' ? null : pk
    if (wall) for (const o of model.elements) if (o.kind === 'opening' && o.wall === wall) {
      lin(P([o.offset - o.width / 2, 0, o.sill]), P([o.offset + o.width / 2, 0, o.sill]), H, -step * 0.8)
      lin(P([o.offset + o.width / 2, 0, o.sill]), P([o.offset + o.width / 2, 0, o.sill + o.height]), V, -step * 0.8)
    }
    return out
  }
  if (pk === 'left' || pk === 'right') {
    const x = pk === 'left' ? 0 : W
    for (let i = 0; i < ys.length - 1; i++) lin(P([x, ys[i]!, 0]), P([x, ys[i + 1]!, 0]), H, -step * 1.6)
    lin(P([x, 0, 0]), P([x, L, 0]), H, -step * 2.6)
    const a = P([x, 0, 0])
    const b = P([x, L, 0])
    const leftY = a[0] < b[0] ? 0 : L
    lin(P([x, leftY, 0]), P([x, leftY, k.columnHeights[x === 0 ? 0 : 1]]), V, step * 1.6)
    for (const o of model.elements) if (o.kind === 'opening' && o.wall === pk) {
      lin(P([x, o.offset - o.width / 2, o.sill]), P([x, o.offset + o.width / 2, o.sill]), H, -step * 0.8)
      lin(P([x, o.offset + o.width / 2, o.sill]), P([x, o.offset + o.width / 2, o.sill + o.height]), V, -step * 0.8)
    }
  }
  return out
}

/* --------------------------------------------------- Associative anchors */
export interface PartLookup {
  byId: Map<string, Part>
  byElement: Map<string, Part[]>
}
export function partLookup(gen: Generated): PartLookup {
  const byId = new Map<string, Part>()
  const byElement = new Map<string, Part[]>()
  for (const p of gen.parts) {
    byId.set(p.id, p)
    if (p.elementId) byElement.set(p.elementId, [...(byElement.get(p.elementId) ?? []), p])
  }
  return { byId, byElement }
}

export function anchorPoint3(ref: NonNullable<Anchor['ref']>, look: PartLookup): V3 | null {
  const part = look.byId.get(ref.id) ?? look.byElement.get(ref.id)?.[0]
  if (!part) return null
  return shapeHandles(part.shape).find((h) => h.handle === ref.handle)?.p ?? null
}

export function resolveAnchor(a: Anchor, pk: ProjectionKey, look: PartLookup): { pt: V2; ok: boolean } {
  if (!a.ref) return { pt: a.pt, ok: true }
  const p = anchorPoint3(a.ref, look)
  return p ? { pt: proj(pk, p), ok: true } : { pt: a.pt, ok: false }
}

/** User-placed dimensions of a view, measured from the current geometry. */
export function userDims(model: DesignModel, gen: Generated, view: ViewKey, look = partLookup(gen)): DimGeom[] {
  const pk = projectionOf(view, model)
  const out: DimGeom[] = []
  for (const a of model.annotations) {
    if (a.view !== view || !a.visible) continue
    if (a.type === 'dim-linear') {
      const r1 = resolveAnchor(a.a, pk, look)
      const r2 = resolveAnchor(a.b, pk, look)
      const dir = a.orient === 'h' ? H : a.orient === 'v' ? V : norm2(sub2(r2.pt, r1.pt))
      out.push({ kind: 'linear', id: a.id, p1: r1.pt, p2: r2.pt, dir: dir[0] === 0 && dir[1] === 0 ? H : dir, offset: a.offset, value: linearValue(r1.pt, r2.pt, dir), auto: false, dangling: !r1.ok || !r2.ok })
    } else if (a.type === 'dim-angular') {
      const c = resolveAnchor(a.vertex, pk, look)
      const p1 = resolveAnchor(a.a, pk, look)
      const p2 = resolveAnchor(a.b, pk, look)
      const a1 = Math.atan2(p1.pt[1] - c.pt[1], p1.pt[0] - c.pt[0])
      const a2 = Math.atan2(p2.pt[1] - c.pt[1], p2.pt[0] - c.pt[0])
      let sweep = a2 - a1
      while (sweep < 0) sweep += Math.PI * 2
      const [s1, s2] = sweep > Math.PI ? [a2, a1 + Math.PI * 2] : [a1, a1 + sweep]
      out.push({ kind: 'angular', id: a.id, c: c.pt, a1: s1, a2: s2, r: a.radius, value: ((s2 - s1) * 180) / Math.PI, auto: false, dangling: !c.ok || !p1.ok || !p2.ok })
    } else if (a.type === 'dim-radial') {
      const el = model.elements.find((e) => e.id === a.target)
      if (!el || (el.kind !== 'cylinder' && el.kind !== 'arc')) {
        out.push({ kind: 'radial', id: a.id, c: [0, 0], r: 0, angle: a.angle, mode: a.mode, value: 0, auto: false, dangling: true })
        continue
      }
      const c = proj(pk, el.position)
      out.push({ kind: 'radial', id: a.id, c, r: el.radius, angle: a.angle, mode: a.mode, value: a.mode === 'diameter' ? el.radius * 2 : el.radius, auto: false })
    }
  }
  return out
}

/** Annotation references that no longer resolve (for validation). */
export function danglingAnnotations(model: DesignModel, gen: Generated): Issue[] {
  const look = partLookup(gen)
  const issues: Issue[] = []
  for (const a of model.annotations) {
    const refs = a.type === 'dim-linear' ? [a.a, a.b] : a.type === 'dim-angular' ? [a.vertex, a.a, a.b] : []
    const broken = refs.some((r) => r.ref && !anchorPoint3(r.ref, look))
    const radialBroken = a.type === 'dim-radial' && !model.elements.some((e) => e.id === a.target)
    if (broken || radialBroken) issues.push({ id: `ref:${a.id}`, severity: 'warning', category: 'references', message: 'A dimension refers to geometry that no longer exists', targets: [a.id], hint: 'Delete the dimension or re-attach it to existing geometry.' })
  }
  return issues
}

export const dimText = (value: number, decimals = 0) => value.toFixed(decimals)
export const near = (a: V2, b: V2, tol: number) => dist2(a, b) <= tol
