import { describe, expect, it } from 'vitest'
import { newModel } from '../model/defaults'
import { generate, LAYER } from '../model/generate'
import { projectAll, projectView } from '../model/views'
import { seedTemplates } from '../store/seed'
import { validateModel } from '../model/validate'

/** Regeneration must stay interactive: every seeded template, and a 60-bay stress case. */
describe('performance budget', () => {
  it('regenerates and projects each template quickly', () => {
    for (const t of seedTemplates()) {
      const m = { ...newModel(t.params), elements: t.elements }
      const t0 = performance.now()
      const g = generate(m)
      const t1 = performance.now()
      const iso = projectAll(g, 'iso', { hiddenLayers: new Set([LAYER.secondary, LAYER.foundations]) })
      const plan = projectView(g, m, 'floor')
      const t2 = performance.now()
      console.log(`${t.id}: ${g.parts.length} parts, generate ${(t1 - t0).toFixed(1)} ms, project ${(t2 - t1).toFixed(1)} ms (${iso.length} iso / ${plan.length} plan prims)`)
      expect(t2 - t0).toBeLessThan(400)
    }
  })
  it('handles a 60-bay, 180 m shed', () => {
    const t = seedTemplates().find((x) => x.id === 'tpl-warehouse')!
    const m = newModel({ ...t.params, length: 180000, bays: 60 })
    const t0 = performance.now()
    const g = generate(m)
    const t1 = performance.now()
    validateModel(m, g, { materials: new Map() })
    const t2 = performance.now()
    console.log(`stress: ${g.parts.length} parts, generate ${(t1 - t0).toFixed(1)} ms, validate ${(t2 - t1).toFixed(1)} ms`)
    expect(g.parts.length).toBeGreaterThan(2000)
    expect(t1 - t0).toBeLessThan(1500)
  })
})
