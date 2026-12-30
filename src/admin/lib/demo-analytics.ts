import { daysBetweenInclusive, type DateRange } from '@/lib/dates'
import { mulberry32 } from '@/lib/utils'

/** Deterministic per-day website metrics — demonstration data only. */
function dayMetrics(key: string) {
  const seed = Number(key.replace(/-/g, ''))
  const r = mulberry32(seed)
  const dow = new Date(`${key}T06:00:00Z`).getUTCDay()
  const weekday = dow === 0 ? 0.52 : dow === 6 ? 0.78 : 1
  const users = Math.round((128 + r() * 46) * weekday)
  const sessions = Math.round(users * (1.24 + r() * 0.14))
  const engaged = Math.round(sessions * (0.54 + r() * 0.09))
  const engagementSec = Math.round(sessions * (92 + r() * 40))
  const whatsapp = Math.round((3 + r() * 6) * weekday)
  const phone = Math.round((2 + r() * 5) * weekday)
  return { key, users, sessions, engaged, engagementSec, whatsapp, phone }
}

export function websiteSeries(range: DateRange) {
  return daysBetweenInclusive(range.from, range.to).map(dayMetrics)
}

export const trafficSources = [
  { label: 'Organic search', share: 0.44 },
  { label: 'Direct', share: 0.19 },
  { label: 'Google Business Profile', share: 0.12 },
  { label: 'Referral', share: 0.09 },
  { label: 'Social', share: 0.08 },
  { label: 'Paid search', share: 0.05 },
  { label: 'Email', share: 0.03 },
]

export const topPages = [
  { path: '/', title: 'Home', share: 0.31, avg: 74 },
  { path: '/services/structural-steel-fabrication', title: 'Structural Steel Fabrication', share: 0.12, avg: 96 },
  { path: '/projects', title: 'Projects', share: 0.11, avg: 88 },
  { path: '/request-quote', title: 'Request a Quote', share: 0.09, avg: 142 },
  { path: '/services/cnc-cutting-bending', title: 'CNC Cutting & Bending', share: 0.07, avg: 81 },
  { path: '/contact', title: 'Contact', share: 0.06, avg: 52 },
  { path: '/about', title: 'About Us', share: 0.05, avg: 63 },
  { path: '/projects/pre-engineered-warehouse-pithampur', title: 'Pre-engineered Warehouse', share: 0.04, avg: 110 },
]

export const geography = [
  { label: 'Indore', share: 0.31 },
  { label: 'Pithampur', share: 0.08 },
  { label: 'Bhopal', share: 0.07 },
  { label: 'Mumbai', share: 0.06 },
  { label: 'Ujjain', share: 0.05 },
  { label: 'Dewas', share: 0.05 },
  { label: 'Pune', share: 0.05 },
  { label: 'Ahmedabad', share: 0.04 },
  { label: 'Other cities', share: 0.29 },
]

export const devices = [
  { label: 'Mobile', share: 0.63 },
  { label: 'Desktop', share: 0.32 },
  { label: 'Tablet', share: 0.05 },
]

export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return `${m}m ${String(s).padStart(2, '0')}s`
}
