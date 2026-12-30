/**
 * Fingerprint of generated geometry. A revision stores the parameters, and the geometry is
 * regenerated from them by the current code. When a generator changes between approval and
 * release, the same revision can produce different members; comparing fingerprints catches that.
 */
import { sha256, stableStringify } from './stable'
import type { Generated } from './types'

/** Rounds every number to 0.1 mm (or 0.1°) so floating point noise does not count as a change. */
function rounded(v: unknown): unknown {
  if (typeof v === 'number') return Math.round(v * 10) / 10 || 0
  if (Array.isArray(v)) return v.map(rounded)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rounded(x)]))
  return v
}

export function geometryFingerprint(gen: Pick<Generated, 'parts'>): string {
  const parts = gen.parts.map((p) => ({ id: p.id, c: p.category, m: p.materialId, h: p.hidden, s: rounded(p.shape) })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return stableStringify(parts)
}

export const geometryHash = (gen: Pick<Generated, 'parts'>) => sha256(geometryFingerprint(gen))
