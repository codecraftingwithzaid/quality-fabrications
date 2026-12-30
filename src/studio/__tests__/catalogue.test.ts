import { describe, expect, it } from 'vitest'
import { companySeed } from '@/data/seed/company'
import { CATALOGUE_BY_CATEGORY, SYSTEM_TEMPLATES } from '../catalogue'
import { LEGACY_TEMPLATE_IDS } from '../catalogue/legacy-seeds'
import { generate } from '../model/generate'
import { exportDesign, parseModel, stableStringify } from '../model/serialize'
import { projectAll, projectView } from '../model/views'
import { validateModel } from '../model/validate'
import { modelFromTemplate } from '../project-factory'
import { seedMaterials, seedSettings } from '../store/seed'
import { allLimitations, applyParameter, isVisible, parameterValues, readTarget, sizeClass } from '../templates'
import { TEMPLATE_CATEGORIES, type DrawingTemplate } from '../types'

const fixtures = import.meta.glob('./fixtures/legacy-templates.json', { eager: true, import: 'default' }) as Record<string, Record<string, unknown>[]>
const LEGACY = fixtures['./fixtures/legacy-templates.json']!
const SETTINGS = { defaultUnits: 'mm' as const, defaultScale: 100, defaultSheetSize: 'A3' as const }
const materials = new Map(seedMaterials().map((m) => [m.id, m.status]))
const rules = seedSettings(companySeed).rules
const usable = SYSTEM_TEMPLATES.filter((t) => t.support !== 'catalogue')
const errorsOf = (t: DrawingTemplate, values?: Record<string, number | string | boolean>) => {
  const model = modelFromTemplate(t, SETTINGS, { values })
  const gen = generate(model)
  const issues = validateModel(model, gen, { materials, ranges: t.ranges, rules, template: t })
  return { model, gen, errors: issues.filter((i) => i.severity === 'error').map((i) => i.message) }
}

describe('template catalogue', () => {
  it('has 124 built-in templates with unique ids, at least ten per category and ten usable per category', () => {
    expect(SYSTEM_TEMPLATES.length).toBe(124)
    expect(new Set(SYSTEM_TEMPLATES.map((t) => t.id)).size).toBe(SYSTEM_TEMPLATES.length)
    for (const c of TEMPLATE_CATEGORIES) {
      const list = CATALOGUE_BY_CATEGORY[c]
      expect(list.length, c).toBeGreaterThanOrEqual(10)
      expect(list.filter((t) => t.support !== 'catalogue').length, c).toBeGreaterThanOrEqual(10)
      expect(list.every((t) => t.category === c), `${c} contains a template of another category`).toBe(true)
    }
  })
  it('documents every template and labels catalogue-only entries honestly', () => {
    for (const t of SYSTEM_TEMPLATES) {
      expect(t.docs.summary.length, t.id).toBeGreaterThan(10)
      expect(t.docs.uses.length, t.id).toBeGreaterThan(0)
      expect(allLimitations(t).length, t.id).toBeGreaterThan(0)
      expect(t.changelog.length, t.id).toBeGreaterThan(0)
      expect(t.origin).toBe('system')
      if (t.support === 'catalogue') {
        expect(t.elements.length + (t.params ? 1 : 0) + t.parameters.length, t.id).toBe(0)
        expect(t.supportNote, t.id).toBeTruthy()
      }
      if (t.support === 'partial') expect(t.supportNote, `${t.id} needs a note saying what is missing`).toBeTruthy()
    }
  })
  it('never claims safety, compliance or capacity', () => {
    const banned = /\b(safe|safely|compliant|complies|compliance|certified|certification|rated (for|to)|capacity of|load rating|designed to|guaranteed)\b/i
    for (const t of SYSTEM_TEMPLATES) {
      const text = [t.name, t.description, t.supportNote ?? '', ...t.docs.uses, ...t.docs.notes, ...t.docs.limitations, ...t.parameters.map((p) => `${p.label} ${p.help ?? ''}`), ...t.rules.map((r) => r.message)].join(' | ')
      expect(text, t.id).not.toMatch(banned)
    }
  })
  it('keeps the first-release templates under their ids with identical content', () => {
    for (const id of LEGACY_TEMPLATE_IDS) {
      const now = SYSTEM_TEMPLATES.find((t) => t.id === id)!
      const then = LEGACY.find((t) => t.id === id)!
      expect(now, id).toBeTruthy()
      for (const k of ['name', 'description', 'version', 'params', 'ranges', 'roofOptions', 'presets', 'configurations', 'elements'] as const) expect(stableStringify(now[k]), `${id}.${k}`).toBe(stableStringify(then[k]))
    }
  })
})

describe('every usable template generates through the New Design factory', () => {
  for (const t of usable) {
    it(`${t.id}`, () => {
      const before = stableStringify(t)
      const t0 = performance.now()
      const { model, gen, errors } = errorsOf(t)
      const ms = performance.now() - t0
      expect(errors, 'errors at defaults').toEqual([])
      if (t.family !== 'free') expect(gen.parts.length).toBeGreaterThan(0)
      if (t.family !== 'free') expect(sizeClass(gen.bounds), 'declared scale').toBe(t.scale)
      expect(ms, 'generation time').toBeLessThan(400)
      // Parameters resolve and survive both ends of their ranges.
      const values = parameterValues(t, model)
      for (const p of t.parameters) {
        expect(readTarget(model, p.target), `${p.key} target`).not.toBeUndefined()
        if (!isVisible(p, values)) continue
        const probes = p.kind === 'choice' ? (p.options ?? []).map((o) => o.value) : p.kind === 'boolean' ? [true, false] : p.range ? [p.range[0], p.range[1]] : []
        for (const v of probes) {
          const r = errorsOf(t, { ...values, [p.key]: v })
          expect(r.errors, `${p.key} = ${String(v)}`).toEqual([])
          expect(r.gen.parts.length + (t.family === 'free' ? 1 : 0), `${p.key} = ${String(v)} generated nothing`).toBeGreaterThan(0)
        }
      }
      // Configurations apply cleanly.
      for (const c of t.configurations) expect(generate(modelFromTemplate(t, SETTINGS, { configurationId: c.id })).issues.filter((i) => i.severity === 'error'), c.id).toEqual([])
      // Round trip through the native file format.
      const back = parseModel(exportDesign(model, { title: t.name, number: 'T' }))
      expect(back.ok).toBe(true)
      if (back.ok) expect(stableStringify(generate(back.model).parts)).toBe(stableStringify(gen.parts))
      // Previews project in 2D.
      if (t.family !== 'free') {
        expect(projectAll(gen, 'iso').length).toBeGreaterThan(0)
        expect(projectView(gen, model, 'front').length).toBeGreaterThan(0)
      }
      // Creating a design never changes the template.
      expect(stableStringify(t)).toBe(before)
    })
  }
})

describe('template parameters', () => {
  it('apply linked targets with their mapping', () => {
    const t = SYSTEM_TEMPLATES.find((x) => x.id === 'sys-loading-platform')!
    const m = modelFromTemplate(t, SETTINGS)
    const height = t.parameters.find((p) => p.key === 'height')!
    const ramp = t.parameters.find((p) => p.key === 'ramp.length')!
    const m2 = applyParameter(applyParameter(m, height, 1000), ramp, 12000)
    const r = m2.elements.find((e) => e.id === 'ramp')!
    expect(r.kind === 'assembly' && r.params.rise).toBe(1000)
    expect(r.kind === 'assembly' && r.position[0]).toBe(18000)
    expect(readTarget(m2, ramp.target)).toBe(12000)
  })
})
