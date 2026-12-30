import { add, applyM3, cross, dot, eulerToM3, len, mul, norm, sub, toRad } from './math'
import { profileExtents } from './profiles'
import type { Part, PartShape, V3 } from './types'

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
    case 'prism': {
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

/** Extrusion axis of a prism in world space. */
export const prismAxis = (shape: Extract<PartShape, { type: 'prism' }>) => applyM3(eulerToM3(shape.rotation), [0, 0, 1])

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
  }
}
