/**
 * Date handling. Calendar dates are stored as ISO `YYYY-MM-DD`, instants as ISO
 * timestamps. "Today" and day buckets are resolved in the business time zone
 * (IANA zone from company settings) so computed statuses such as Overdue and
 * Expired match what the office in Indore sees.
 */
export const BUSINESS_TZ = 'Asia/Kolkata'

const dayKeyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })

/** Calendar day (YYYY-MM-DD) of an instant in the business time zone. */
export function dayKey(input: string | Date) {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) return input
  return dayKeyFmt.format(typeof input === 'string' ? new Date(input) : input)
}

export function todayKey() {
  return dayKey(new Date())
}

function keyToUTC(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!)
}

export function addDaysKey(key: string, days: number) {
  return new Date(keyToUTC(key) + days * 86_400_000).toISOString().slice(0, 10)
}

export function diffDays(a: string, b: string) {
  return Math.round((keyToUTC(dayKey(a)) - keyToUTC(dayKey(b))) / 86_400_000)
}

export function daysBetweenInclusive(from: string, to: string) {
  const out: string[] = []
  for (let k = from; k <= to; k = addDaysKey(k, 1)) out.push(k)
  return out
}

/** ISO timestamp `days` ago at a given IST hour — used by seed data. */
export function isoDaysAgo(days: number, hour = 11, minute = 0) {
  const key = addDaysKey(todayKey(), -days)
  // IST is UTC+05:30 with no DST.
  const utc = keyToUTC(key) + (hour * 60 + minute - 330) * 60_000
  return new Date(utc).toISOString()
}

export function dateKeyDaysFromToday(days: number) {
  return addDaysKey(todayKey(), days)
}

export type RangePreset = 'today' | '7d' | '30d' | '90d' | 'custom'
export interface DateRange {
  from: string
  to: string
}

export const rangePresets: { value: Exclude<RangePreset, 'custom'>; label: string; short: string }[] = [
  { value: 'today', label: 'Today', short: 'Today' },
  { value: '7d', label: 'Last 7 days', short: '7D' },
  { value: '30d', label: 'Last 30 days', short: '30D' },
  { value: '90d', label: 'Last 90 days', short: '90D' },
]

export function resolveRange(preset: RangePreset, custom?: DateRange): DateRange {
  const today = todayKey()
  switch (preset) {
    case 'today':
      return { from: today, to: today }
    case '7d':
      return { from: addDaysKey(today, -6), to: today }
    case '30d':
      return { from: addDaysKey(today, -29), to: today }
    case '90d':
      return { from: addDaysKey(today, -89), to: today }
    case 'custom':
      return custom ?? { from: addDaysKey(today, -29), to: today }
  }
}

/** Same-length window immediately before `range`, for period-over-period deltas. */
export function previousRange(range: DateRange): DateRange {
  const len = diffDays(range.to, range.from) + 1
  return { from: addDaysKey(range.from, -len), to: addDaysKey(range.from, -1) }
}

export function inRange(input: string | undefined, range: DateRange) {
  if (!input) return false
  const k = dayKey(input)
  return k >= range.from && k <= range.to
}

const fmtCache = new Map<string, Intl.DateTimeFormat>()
function fmt(opts: Intl.DateTimeFormatOptions) {
  const key = JSON.stringify(opts)
  let f = fmtCache.get(key)
  if (!f) {
    f = new Intl.DateTimeFormat('en-IN', { timeZone: BUSINESS_TZ, ...opts })
    fmtCache.set(key, f)
  }
  return f
}

function toDate(input: string | Date) {
  if (input instanceof Date) return input
  // Treat bare calendar dates as midday UTC so every zone renders the same day.
  return /^\d{4}-\d{2}-\d{2}$/.test(input) ? new Date(`${input}T06:30:00Z`) : new Date(input)
}

export type DateStyle = 'medium' | 'short' | 'long' | 'datetime' | 'time' | 'month'

/** Single formatting edge for all dates in the product. */
export function formatDate(input: string | Date | undefined | null, style: DateStyle = 'medium') {
  if (!input) return '—'
  const d = toDate(input)
  if (Number.isNaN(d.getTime())) return '—'
  switch (style) {
    case 'short':
      return fmt({ day: 'numeric', month: 'short' }).format(d)
    case 'long':
      return fmt({ day: 'numeric', month: 'long', year: 'numeric' }).format(d)
    case 'datetime':
      return fmt({ day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d)
    case 'time':
      return fmt({ hour: 'numeric', minute: '2-digit' }).format(d)
    case 'month':
      return fmt({ month: 'short', year: '2-digit' }).format(d)
    default:
      return fmt({ day: 'numeric', month: 'short', year: 'numeric' }).format(d)
  }
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
export function relativeTime(iso: string | undefined) {
  if (!iso) return '—'
  const diffSec = (new Date(iso).getTime() - Date.now()) / 1000
  const abs = Math.abs(diffSec)
  if (abs < 60) return 'just now'
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour')
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), 'day')
  return formatDate(iso)
}

/** Relative wording for calendar dates (due dates, follow-ups). */
export function relativeDay(key: string | undefined) {
  if (!key) return '—'
  const d = diffDays(key, todayKey())
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d === -1) return 'Yesterday'
  if (d > 1 && d < 7) return `In ${d} days`
  if (d < -1 && d > -30) return `${-d} days ago`
  return formatDate(key)
}

/** Indian financial year label for document numbers, e.g. "26-27" (April–March). */
export function financialYear(key = todayKey()) {
  const [y, m] = key.split('-').map(Number)
  const start = m! >= 4 ? y! : y! - 1
  return `${String(start).slice(2)}-${String(start + 1).slice(2)}`
}
