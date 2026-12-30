import type { DisplayUnit } from './types'

export const DISPLAY_UNITS: { value: DisplayUnit; label: string; short: string }[] = [
  { value: 'mm', label: 'Millimetres', short: 'mm' },
  { value: 'm', label: 'Metres', short: 'm' },
  { value: 'ft-in', label: 'Feet and inches', short: 'ft-in' },
]

const trim = (s: string) => (s.includes('.') ? s.replace(/\.?0+$/, '') : s)

/** Formats a length in millimetres for display. Dimension text on drawings uses `suffix: false`. */
export function formatLength(mm: number, unit: DisplayUnit = 'mm', opts: { decimals?: number; suffix?: boolean; exact?: boolean } = {}) {
  if (!Number.isFinite(mm)) return '—'
  const suffix = opts.suffix ?? true
  if (unit === 'm') {
    const v = (mm / 1000).toFixed(opts.decimals ?? 3)
    return `${opts.exact ? v : trim(v)}${suffix ? ' m' : ''}`
  }
  if (unit === 'ft-in') {
    const sign = mm < 0 ? '-' : ''
    const totalIn = Math.abs(mm) / 25.4
    let ft = Math.floor(totalIn / 12)
    let inch = Math.round((totalIn - ft * 12) * 8) / 8
    if (inch >= 12) {
      ft += 1
      inch -= 12
    }
    const inchText = trim(inch.toFixed(3))
    return `${sign}${ft}'-${inchText}"`
  }
  const d = opts.decimals ?? 0
  const v = mm.toFixed(d)
  return `${opts.exact ? v : trim(v)}${suffix ? ' mm' : ''}`
}

/** Parses user input into millimetres. Accepts "30000", "30 m", "3000mm", "12'6\"", "12 ft", "6 in". */
export function parseLength(input: string, unit: DisplayUnit = 'mm'): number | null {
  const s = input.trim().toLowerCase().replace(/,/g, '')
  if (!s) return null
  const ftIn = s.match(/^(-?\d+(?:\.\d+)?)\s*(?:'|ft)\s*-?\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in)?)?$/)
  if (ftIn) return round3((Number(ftIn[1]) * 12 + Number(ftIn[2] ?? 0)) * 25.4)
  const m = s.match(/^(-?\d+(?:\.\d+)?)\s*(mm|cm|m|in|"|ft)?$/)
  if (!m) return null
  const n = Number(m[1])
  if (!Number.isFinite(n)) return null
  const u = m[2] ?? (unit === 'm' ? 'm' : unit === 'ft-in' ? 'ft' : 'mm')
  const factor = u === 'mm' ? 1 : u === 'cm' ? 10 : u === 'm' ? 1000 : u === 'in' || u === '"' ? 25.4 : 304.8
  return round3(n * factor)
}

const round3 = (n: number) => Math.round(n * 1000) / 1000

export function formatAngle(deg: number, decimals = 1) {
  return Number.isFinite(deg) ? `${trim(deg.toFixed(decimals))}°` : '—'
}

export function formatArea(mm2: number) {
  return `${(mm2 / 1e6).toLocaleString('en-IN', { maximumFractionDigits: 1 })} m²`
}

export function formatWeight(kg: number) {
  if (!Number.isFinite(kg)) return '—'
  return kg >= 10000 ? `${(kg / 1000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} t` : `${Math.round(kg).toLocaleString('en-IN')} kg`
}

/** Value in the display unit for numeric inputs (no suffix). */
export function toUnit(mm: number, unit: DisplayUnit) {
  return unit === 'm' ? mm / 1000 : unit === 'ft-in' ? mm / 304.8 : mm
}
export function fromUnit(value: number, unit: DisplayUnit) {
  return unit === 'm' ? value * 1000 : unit === 'ft-in' ? value * 304.8 : value
}
export const unitSuffix = (unit: DisplayUnit) => (unit === 'm' ? 'm' : unit === 'ft-in' ? 'ft' : 'mm')

/** Standard drawing scales (denominators). */
export const STANDARD_SCALES = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000] as const
export const scaleLabel = (denominator: number) => (denominator <= 1 ? '1:1' : `1:${denominator}`)
