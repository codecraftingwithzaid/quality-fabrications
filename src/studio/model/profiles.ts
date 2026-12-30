import type { Profile, V2 } from './types'

/**
 * Section outlines in local member coordinates: v = width axis, w = depth axis, centred on the
 * bounding box. Used for 3D extrusion and end-on 2D views. Shapes are conceptual geometry only.
 */
export function profileOutline(p: Profile): V2[] {
  const { d, b, t } = p
  const tf = p.tf ?? t
  const hb = b / 2
  const hd = d / 2
  switch (p.shape) {
    case 'I':
      return [[-hb, -hd], [hb, -hd], [hb, -hd + tf], [t / 2, -hd + tf], [t / 2, hd - tf], [hb, hd - tf], [hb, hd], [-hb, hd], [-hb, hd - tf], [-t / 2, hd - tf], [-t / 2, -hd + tf], [-hb, -hd + tf]]
    case 'C': {
      const L = p.lip ?? 0
      if (L > tf) {
        return [[-hb, -hd], [hb, -hd], [hb, -hd + L], [hb - t, -hd + L], [hb - t, -hd + tf], [-hb + t, -hd + tf], [-hb + t, hd - tf], [hb - t, hd - tf], [hb - t, hd - L], [hb, hd - L], [hb, hd], [-hb, hd]]
      }
      return [[-hb, -hd], [hb, -hd], [hb, -hd + tf], [-hb + t, -hd + tf], [-hb + t, hd - tf], [hb, hd - tf], [hb, hd], [-hb, hd]]
    }
    case 'Z':
      return [[-b + t / 2, -hd], [t / 2, -hd], [t / 2, hd - tf], [b - t / 2, hd - tf], [b - t / 2, hd], [-t / 2, hd], [-t / 2, -hd + tf], [-b + t / 2, -hd + tf]]
    case 'L':
      return [[-hb, -hd], [hb, -hd], [hb, -hd + t], [-hb + t, -hd + t], [-hb + t, hd], [-hb, hd]]
    case 'RHS':
    case 'FLAT':
      return [[-hb, -hd], [hb, -hd], [hb, hd], [-hb, hd]]
    case 'CHS':
    case 'ROD':
      return circle(d / 2, 20)
  }
}

/** Inner outline (hole) for hollow sections. */
export function profileHole(p: Profile): V2[] | null {
  if (p.shape === 'RHS' && p.b > 2 * p.t && p.d > 2 * p.t) {
    const hb = p.b / 2 - p.t
    const hd = p.d / 2 - p.t
    return [[-hb, -hd], [-hb, hd], [hb, hd], [hb, -hd]]
  }
  if (p.shape === 'CHS' && p.d > 2 * p.t) return circle(p.d / 2 - p.t, 20).reverse()
  return null
}

function circle(r: number, n: number): V2[] {
  return Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * Math.PI * 2), r * Math.sin((i / n) * Math.PI * 2)] as V2)
}

/** Width (along v) and depth (along w) of the section bounding box. */
export function profileExtents(p: Profile): [number, number] {
  if (p.shape === 'CHS' || p.shape === 'ROD') return [p.d, p.d]
  if (p.shape === 'Z') return [2 * p.b - p.t, p.d]
  return [p.b, p.d]
}

export const isRound = (p: Profile) => p.shape === 'CHS' || p.shape === 'ROD'

/** Cross-section area in mm² (nominal, square corners). */
export function profileArea(p: Profile) {
  const { d, b, t } = p
  const tf = p.tf ?? t
  switch (p.shape) {
    case 'I':
      return 2 * b * tf + (d - 2 * tf) * t
    case 'C': {
      const L = p.lip ?? 0
      return 2 * b * tf + (d - 2 * tf) * t + (L > tf ? 2 * (L - tf) * t : 0)
    }
    case 'Z':
      return 2 * b * tf + (d - 2 * tf) * t
    case 'RHS':
      return b * d - Math.max(0, b - 2 * t) * Math.max(0, d - 2 * t)
    case 'CHS':
      return (Math.PI / 4) * (d * d - Math.max(0, d - 2 * t) ** 2)
    case 'L':
      return (b + d - t) * t
    case 'FLAT':
      return b * d
    case 'ROD':
      return (Math.PI / 4) * d * d
  }
}

const n = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(/\.0$/, ''))
export function profileLabel(p: Profile) {
  switch (p.shape) {
    case 'I':
      return `I ${n(p.d)}×${n(p.b)}×${n(p.t)}×${n(p.tf ?? p.t)}`
    case 'C':
      return `C ${n(p.d)}×${n(p.b)}${p.lip ? `×${n(p.lip)}` : ''}×${n(p.t)}`
    case 'Z':
      return `Z ${n(p.d)}×${n(p.b)}×${n(p.t)}`
    case 'RHS':
      return `RHS ${n(p.b)}×${n(p.d)}×${n(p.t)}`
    case 'CHS':
      return `CHS ${n(p.d)}×${n(p.t)}`
    case 'L':
      return `L ${n(p.b)}×${n(p.d)}×${n(p.t)}`
    case 'FLAT':
      return `FLAT ${n(p.b)}×${n(p.d)}`
    case 'ROD':
      return `ROD Ø${n(p.d)}`
  }
}
export const profileKey = (p: Profile) => `${p.shape}:${p.d}:${p.b}:${p.t}:${p.tf ?? ''}:${p.lip ?? ''}`

export const PROFILE_SHAPE_LABELS: Record<Profile['shape'], string> = {
  I: 'I-section',
  C: 'Channel (C)',
  Z: 'Z-section',
  RHS: 'Rectangular hollow (RHS)',
  CHS: 'Circular hollow (CHS)',
  L: 'Angle (L)',
  FLAT: 'Flat bar / plate',
  ROD: 'Round rod',
}

/** Validates the outline can be built. Returns a message or null. */
export function profileProblem(p: Profile): string | null {
  const vals = [p.d, p.b, p.t, p.tf ?? p.t]
  if (vals.some((v) => !Number.isFinite(v) || v <= 0)) return 'Section dimensions must be greater than zero'
  if (p.shape === 'I' && (p.t >= p.b || 2 * (p.tf ?? p.t) >= p.d)) return 'Web or flange thickness is too large for the section'
  if ((p.shape === 'C' || p.shape === 'Z') && (2 * p.t >= p.b || 2 * (p.tf ?? p.t) >= p.d)) return 'Thickness is too large for the section'
  if ((p.shape === 'RHS' || p.shape === 'CHS') && 2 * p.t >= Math.min(p.b, p.d)) return 'Wall thickness is too large for the section'
  if (p.shape === 'L' && (p.t >= p.b || p.t >= p.d)) return 'Leg thickness is too large'
  return null
}
