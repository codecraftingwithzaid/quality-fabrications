import { describe, expect, it } from 'vitest'
import { SYSTEM_TEMPLATES } from '../catalogue'
import { newModel } from '../model/defaults'
import { generate, LAYER } from '../model/generate'
import { projectAll, projectView } from '../model/views'
import { validateModel } from '../model/validate'
import { modelFromTemplate, structureFromTemplate } from '../project-factory'
const SETTINGS = { defaultUnits: 'mm', defaultScale: 100, defaultSheetSize: 'A3' } as const
/** Regeneration must stay interactive: every creatable built-in template, and a 60-bay stress case. */
describe('performance budget', () => {
  it('regenerates and projects each template quickly', () => {
    let slowest = { id: '', ms: 0 }
    for (const t of SYSTEM_TEMPLATES.filter((x) => x.support !== 'catalogue')) {
      const m = modelFromTemplate(t, SETTINGS)
      const t0 = performance.now()
      const g = generate(m)
      const t1 = performance.now()
      projectAll(g, 'iso', { hiddenLayers: new Set([LAYER.secondary, LAYER.foundations]) })
      projectView(g, m, 'floor')
      const t2 = performance.now()
      if (t2 - t0 > slowest.ms) slowest = { id: `${t.id} (${g.parts.length} parts, generate ${(t1 - t0).toFixed(1)} ms)`, ms: t2 - t0 }
      expect(t2 - t0, t.id).toBeLessThan(400)
    }
    console.log(`slowest template: ${slowest.id}, ${slowest.ms.toFixed(1)} ms total`)
  })
  it('handles a 60-bay, 180 m shed', () => {
    const t = SYSTEM_TEMPLATES.find((x) => x.id === 'tpl-warehouse')!
    const m = newModel({ ...structureFromTemplate(t)!, length: 180000, bays: 60 })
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
