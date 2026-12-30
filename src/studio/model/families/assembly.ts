/**
 * Turns an assembly element into placed parts: reads its parameters through the family schema,
 * runs the family generator in local coordinates and places the result (position and rotation,
 * or a host wall of the shed). Problems become validation issues; nothing is thrown at callers.
 */
import { LAYER, MAT } from '../constants'
import { add, applyM3, eulerToM3, m3ToEuler, mulM3, type M3 } from '../math'
import type { StructureContext } from '../generate'
import type { AssemblyElement, AssemblyInfo, FamilyParams, GridLine, Issue, Part, PartShape, V3 } from '../types'
import { createSink, makeReader } from './blocks'
import { getFamily } from './index'

/** Stored parameters upgraded to the current family version and filled with defaults. */
export function assemblyParams(el: Pick<AssemblyElement, 'family' | 'familyVersion' | 'params'>): FamilyParams {
  const fam = getFamily(el.family)
  if (!fam) return el.params
  const migrated = fam.migrate && el.familyVersion < fam.version ? fam.migrate(el.params, el.familyVersion) : el.params
  return { ...fam.defaults, ...migrated }
}

export function hostPlacement(host: NonNullable<AssemblyElement['host']>, ctx: StructureContext): { position: V3; rotation: V3 } {
  const o = ctx.pd
  switch (host.wall) {
    case 'front':
      return { position: [host.offset, ctx.faces.front - o, host.elevation], rotation: [0, 0, 180] }
    case 'rear':
      return { position: [host.offset, ctx.faces.rear + o, host.elevation], rotation: [0, 0, 0] }
    case 'left':
      return { position: [ctx.faces.left - o, host.offset, host.elevation], rotation: [0, 0, 90] }
    case 'right':
      return { position: [ctx.faces.right + o, host.offset, host.elevation], rotation: [0, 0, -90] }
  }
}

function place(sh: PartShape, T: (p: V3) => V3, R: M3, identity: boolean): PartShape {
  const rot = (r: V3): V3 => (identity ? r : m3ToEuler(mulM3(R, eulerToM3(r))))
  switch (sh.type) {
    case 'member':
    case 'cylinder':
      return { ...sh, start: T(sh.start), end: T(sh.end) }
    case 'box':
      return { ...sh, center: T(sh.center), rotation: rot(sh.rotation) }
    case 'prism':
    case 'loft':
      return { ...sh, origin: T(sh.origin), rotation: rot(sh.rotation) }
  }
}

function shift(sh: PartShape, d: V3): PartShape {
  switch (sh.type) {
    case 'member':
    case 'cylinder':
      return { ...sh, start: add(sh.start, d), end: add(sh.end, d) }
    case 'box':
      return { ...sh, center: add(sh.center, d) }
    case 'prism':
    case 'loft':
      return { ...sh, origin: add(sh.origin, d) }
  }
}

/** Grid lines survive placement only for quarter-turn rotations about Z. */
function placeGrids(g: { x: GridLine[]; y: GridLine[] }, P: V3, rot: V3, dx: number) {
  if (Math.abs(rot[0]) > 0.01 || Math.abs(rot[1]) > 0.01) return null
  const q = (((Math.round(rot[2] / 90) % 4) + 4) % 4)
  if (Math.abs(rot[2] - Math.round(rot[2] / 90) * 90) > 0.01) return null
  const xs = g.x.map((l) => ({ ...l, pos: l.pos + dx }))
  const ys = g.y
  const map = (lines: GridLine[], base: number, sign: number) => lines.map((l) => ({ label: l.label, pos: base + sign * l.pos })).sort((a, b) => a.pos - b.pos)
  switch (q) {
    case 0:
      return { x: map(xs, P[0], 1), y: map(ys, P[1], 1) }
    case 1:
      return { x: map(ys, P[0], -1), y: map(xs, P[1], 1) }
    case 2:
      return { x: map(xs, P[0], -1), y: map(ys, P[1], -1) }
    default:
      return { x: map(ys, P[0], 1), y: map(xs, P[1], -1) }
  }
}

export interface AssemblyResult {
  parts: Part[]
  issues: Issue[]
  info?: AssemblyInfo
  grids?: { x: GridLine[]; y: GridLine[] } | null
  views?: { sectionY?: number; floorCut?: number }
}

export function assemblyParts(el: AssemblyElement, ctx: StructureContext | null): AssemblyResult {
  const fam = getFamily(el.family)
  if (!fam) return { parts: [], issues: [{ id: `fam:${el.id}:missing`, severity: 'error', category: 'references', message: `${el.name}: the "${el.family}" family is not available in this version of the Studio`, targets: [el.id], hint: 'The element is kept unchanged. Delete it or open the design in a version that has this family.' }] }
  const r = makeReader(assemblyParams(el), fam.defaults)
  const problem = fam.problem(r)
  if (problem) return { parts: [], issues: [{ id: `gen:${el.id}`, severity: 'error', category: 'geometry', message: `${el.name}: ${problem}`, targets: [el.id], hint: 'Correct the parameters to regenerate it.' }] }
  const sink = createSink(fam.category, el.materialId ?? (r.s('material') || MAT.steel))
  let out: ReturnType<typeof fam.build>
  try {
    out = fam.build(r, sink)
  } catch {
    return { parts: [], issues: [{ id: `gen:${el.id}`, severity: 'error', category: 'geometry', message: `${el.name} could not be generated from these parameters`, targets: [el.id] }] }
  }
  const issues: Issue[] = []
  let position = el.position
  let rotation = el.rotation
  let dx = 0
  if (el.host) {
    if (ctx) {
      const h = hostPlacement(el.host, ctx)
      position = h.position
      rotation = h.rotation
      // Hosted assemblies are centred on the offset along the wall.
      let lo = Infinity
      let hi = -Infinity
      for (const p of sink.parts) {
        const c = p.shape.type === 'member' || p.shape.type === 'cylinder' ? [p.shape.start[0], p.shape.end[0]] : p.shape.type === 'box' ? [p.shape.center[0]] : [p.shape.origin[0]]
        for (const x of c) {
          if (x < lo) lo = x
          if (x > hi) hi = x
        }
      }
      if (Number.isFinite(lo)) dx = -(lo + hi) / 2
    } else issues.push({ id: `host:${el.id}`, severity: 'warning', category: 'references', message: `${el.name} is set to follow a wall, but the design has no parametric structure`, targets: [el.id], hint: 'It is placed at its own position instead.' })
  }
  const R = eulerToM3(rotation)
  const identity = rotation[0] === 0 && rotation[1] === 0 && rotation[2] === 0
  const T = (p: V3): V3 => (identity ? add(position, p) : add(position, applyM3(R, p)))
  const d: V3 = [dx, 0, 0]
  const parts: Part[] = sink.parts.map((lp) => ({
    id: `${el.id}:${lp.id}`,
    source: 'element',
    elementId: el.id,
    category: lp.category,
    label: `${el.name} · ${lp.label}`,
    shape: place(dx ? shift(lp.shape, d) : lp.shape, T, R, identity),
    materialId: lp.materialId,
    finishId: el.finishId,
    colour: el.colour,
    layerId: el.layerId,
    hidden: !el.visible,
    locked: el.locked,
    meta: lp.meta,
  }))
  for (const c of fam.checks?.(r, out) ?? []) issues.push({ id: `fam:${el.id}:${c.id}`, severity: c.severity, category: 'geometry', message: `${el.name}: ${c.message}`, targets: [el.id], hint: c.hint })
  const info: AssemblyInfo = {
    family: fam.id,
    metrics: out.metrics,
    dims: (out.dims ?? []).map((h) => ({ a: T(add(h.a, d)), b: T(add(h.b, d)), side: h.side ?? -1, level: h.level ?? 0 })),
    attached: !!out.attached || !!el.host,
  }
  return { parts, issues, info, grids: out.grids ? placeGrids(out.grids, position, rotation, dx) : null, views: out.views }
}

/** A new assembly of a family with its default parameters, placed at `position`. */
export function newAssembly(id: string, family: string, position: V3, name?: string): AssemblyElement | null {
  const fam = getFamily(family)
  if (!fam) return null
  return { id, name: name ?? fam.label, category: fam.category, layerId: LAYER.components, visible: true, locked: false, metadata: {}, kind: 'assembly', family: fam.id, familyVersion: fam.version, position, rotation: [0, 0, 0], params: structuredClone(fam.defaults) }
}
