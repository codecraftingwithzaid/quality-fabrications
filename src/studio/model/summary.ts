import { generate } from './generate'
import { issueCounts } from './validate'
import type { DesignModel, Generated } from './types'
import type { ProjectSummary } from '../types'

/**
 * Size and counts shown in project lists. Sheds report their parameters, as before; designs built
 * from parametric assemblies report the measured extents of their geometry.
 */
export function summarize(model: DesignModel, gen: Generated = generate(model)): ProjectSummary {
  const s = model.structure
  const counts = issueCounts(gen.issues)
  const visible = gen.parts.filter((p) => !p.hidden)
  const base = { parts: visible.length, errors: counts.errors, warnings: counts.warnings }
  if (s) return { length: s.length, width: s.width, height: gen.key?.ridge ?? 0, roof: s.roof.type, bays: s.bays, ...base }
  if (!visible.length || !model.elements.some((e) => e.kind === 'assembly')) return { length: 0, width: 0, height: 0, roof: 'none', bays: 0, ...base }
  const b = gen.bounds
  return { length: Math.round(b.max[1] - b.min[1]), width: Math.round(b.max[0] - b.min[0]), height: Math.round(b.max[2]), roof: 'none', bays: 0, ...base }
}
