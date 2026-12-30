import { beforeEach, describe, expect, it } from 'vitest'
import { useBusiness } from '@/store/business-store'
import { SYSTEM_TEMPLATES, systemTemplate } from '../catalogue'
import { legacySeedTemplates } from '../catalogue/legacy-seeds'
import { canCreateFrom, findTemplate, isFeatured, mergeLibrary, recentTemplateIds } from '../library'
import { elementFromPart, explodeAssembly } from '../model/explode'
import { FAMILY_LIST } from '../model/families'
import { newAssembly } from '../model/families/assembly'
import { generate } from '../model/generate'
import { geometryFingerprint, geometryHash } from '../model/geometry-hash'
import { newModel } from '../model/defaults'
import { exportDesign, parseModel, stableStringify } from '../model/serialize'
import { summarize } from '../model/summary'
import type { DesignModel, Generated, Part } from '../model/types'
import { modelFromTemplate, structureFromTemplate } from '../project-factory'
import { submitRevision } from '../revision-actions'
import { checkRevisionGeometry, GEOMETRY_CHANGED, generateDeliverable } from '../sheets/generate'
import { SEED_PARTS } from '../store/seed'
import { createStudioSeed, migrateStudio, useStudio } from '../store/studio-store'
import { templateFromDesign } from '../template-from-design'
import { designLimitations, isVisible, normalizeTemplate, shedParameters, syncShedParameters, templateSheetNote } from '../templates'
import type { DrawingProject, TemplateParameter } from '../types'

const SETTINGS = { defaultUnits: 'mm' as const, defaultScale: 100, defaultSheetSize: 'A3' as const }
const OWNER = 'u-rohit'
const DESIGNER = 'u-vikram'
const VIEWER = 'u-priya'
const studio = () => useStudio.getState()
beforeEach(() => {
  useStudio.setState(createStudioSeed())
  useBusiness.getState().resetBusiness()
})

/** Shapes of parts without ids or labels, sorted, rounded: two sets of parts with the same geometry compare equal. */
const shapes = (parts: Part[]) => JSON.parse(geometryFingerprint({ parts: parts.map((p, i) => ({ ...p, id: String(i), hidden: false })) })).map((x: { s: unknown; c: string; m: string }) => JSON.stringify([x.c, x.m, x.s])).sort()

describe('store version 1 → 2 migration', () => {
  it('drops unchanged seeded templates, keeps edited ones as company templates and maps categories', () => {
    const seeds = legacySeedTemplates()
    const edited = { ...seeds[0]!, name: 'Industrial shed (our version)' }
    const custom = { ...seeds[2]!, id: 'tpl_custom1', name: 'Our factory', category: 'workshop' }
    const v1 = {
      templates: [edited, ...seeds.slice(1), custom],
      projects: [{ id: 'p1', category: 'parking-shed' }, { id: 'p2', category: 'custom' }, { id: 'p3', category: 'storage-platforms' }],
      materials: [],
      components: [],
    }
    const out = migrateStudio(structuredClone(v1), 1)
    expect(out.templates!.map((t) => t.id)).toEqual([edited.id, 'tpl_custom1'])
    expect(out.templates!.every((t) => t.origin === 'company')).toBe(true)
    expect(out.templates![1]!.category).toBe('factory-buildings')
    expect(out.projects!.map((p) => p.category)).toEqual(['sheds-warehouses', 'advanced-custom', 'storage-platforms'])
    expect(out.prefs).toEqual({})
    expect(out.materials!.length).toBeGreaterThan(5)
    // The edited copy replaces the built-in one in the library; the others come from the catalogue.
    const lib = mergeLibrary(out.templates!)
    expect(lib.filter((t) => t.id === edited.id)).toHaveLength(1)
    expect(lib.find((t) => t.id === edited.id)!.name).toBe('Industrial shed (our version)')
    expect(lib.find((t) => t.id === seeds[1]!.id)!.origin).toBe('system')
    expect(lib.length).toBe(SYSTEM_TEMPLATES.length + 1)
    // Fields added by the library are filled in when the old record is read.
    const n = normalizeTemplate(out.templates![1]!)
    expect(n.parameters.map((p) => p.key)).toEqual(shedParameters(n.ranges!, n.roofOptions).map((p) => p.key))
    expect(n.family).toBe('shed')
    expect(n.docs.limitations.length).toBeGreaterThan(0)
  })
  it('leaves version 2 data alone', () => {
    const v2 = { templates: [{ id: 'tpl_x', name: 'X', category: 'infrastructure' }], projects: [] }
    expect(migrateStudio(structuredClone(v2), 2)).toEqual(v2)
  })
})

describe('seed project summaries', () => {
  it('match what the generator produces for the seeded templates', () => {
    for (const [id, parts] of Object.entries(SEED_PARTS)) {
      const t = systemTemplate(id)!
      const s = summarize(modelFromTemplate(t, SETTINGS))
      expect(s.parts, id).toBe(parts)
      expect(s.errors, id).toBe(0)
    }
  })
})

describe('library state', () => {
  it('copies built-in templates into company drafts and protects the originals', () => {
    const src = systemTemplate('sys-stair-straight')!
    const id = studio().duplicateTemplate(src, DESIGNER)
    const copy = studio().templates.find((t) => t.id === id)!
    expect(copy).toMatchObject({ origin: 'company', status: 'draft', version: 1, basedOn: { id: src.id, version: 1 }, authorId: DESIGNER })
    expect(stableStringify(copy.elements)).toBe(stableStringify(src.elements))
    expect(() => studio().saveTemplate({ ...src, name: 'Changed' }, OWNER)).toThrow(/read-only/)
    expect(() => studio().duplicateTemplate(systemTemplate('sys-tensile-canopy')!, OWNER)).toThrow(/Catalogue-only/)
    expect(() => studio().setTemplateStatus(src.id, 'archived', OWNER)).toThrow(/Built-in/)
    expect(() => studio().duplicateTemplate(src, VIEWER)).toThrow()
  })
  it('versions company templates on publish and keeps the changelog', () => {
    const id = studio().duplicateTemplate(systemTemplate('sys-pallet-rack')!, OWNER)
    studio().setTemplateStatus(id, 'published', OWNER, 'First release')
    let t = studio().templates.find((x) => x.id === id)!
    expect(t.version).toBe(1)
    studio().saveTemplate({ ...t, name: 'Pallet racking, 4 levels' }, OWNER)
    t = studio().templates.find((x) => x.id === id)!
    expect(t.status).toBe('draft')
    studio().setTemplateStatus(id, 'published', OWNER, 'Renamed')
    t = studio().templates.find((x) => x.id === id)!
    expect(t.version).toBe(2)
    expect(t.changelog.map((c) => [c.version, c.notes])).toEqual([[1, 'Copied from Selective pallet racking v1.'], [1, 'First release'], [2, 'Renamed']])
    expect(findTemplate(id)!.name).toBe('Pallet racking, 4 levels')
    expect(canCreateFrom(findTemplate(id)!)).toBe(true)
  })
  it('keeps favourites per member and lets administrators feature templates', () => {
    studio().toggleFavourite('sys-fob', DESIGNER)
    studio().toggleFavourite('sys-gazebo', DESIGNER)
    studio().toggleFavourite('sys-fob', OWNER)
    studio().toggleFavourite('sys-gazebo', DESIGNER)
    expect(studio().prefs[DESIGNER]!.favourites).toEqual(['sys-fob'])
    expect(studio().prefs[OWNER]!.favourites).toEqual(['sys-fob'])
    const gazebo = systemTemplate('sys-gazebo')!
    expect(isFeatured(gazebo, studio().settings)).toBe(false)
    studio().setFeatured('sys-gazebo', true, OWNER)
    expect(isFeatured(gazebo, studio().settings)).toBe(true)
    studio().setFeatured('tpl-industrial-shed', false, OWNER)
    expect(isFeatured(systemTemplate('tpl-industrial-shed')!, studio().settings)).toBe(false)
    expect(() => studio().setFeatured('sys-fob', true, DESIGNER)).toThrow()
  })
  it('lists recently used templates from the member’s own projects, newest first', () => {
    const p = (id: string, templateId: string, createdAt: string, createdBy = DESIGNER) => ({ id, templateId, createdAt, createdBy }) as DrawingProject
    const list = [p('a', 'sys-fob', '2026-01-01'), p('b', 'sys-gazebo', '2026-03-01'), p('c', 'sys-fob', '2026-04-01'), p('d', 'sys-silo', '2026-05-01', OWNER)]
    expect(recentTemplateIds(list, DESIGNER)).toEqual(['sys-fob', 'sys-gazebo'])
  })
  it('never offers catalogue-only or unpublished templates for new designs', () => {
    expect(SYSTEM_TEMPLATES.filter(canCreateFrom).length).toBe(118)
    expect(canCreateFrom({ ...systemTemplate('sys-fob')!, status: 'draft' })).toBe(false)
  })
})

describe('template parameters and notes', () => {
  it('rebuilds shed parameters from new ranges and keeps assembly parameters', () => {
    const t = systemTemplate('sys-shed-with-canopy')!
    const own = t.parameters.filter((p) => p.target.to === 'element')
    expect(own.length).toBe(3)
    const next = syncShedParameters({ ...t, ranges: { ...t.ranges!, length: [20000, 40000] }, roofOptions: ['gable'] })
    expect(next.parameters.find((p) => p.key === 'length')!.range).toEqual([20000, 40000])
    expect(next.parameters.find((p) => p.key === 'roof')!.options!.map((o) => o.value)).toEqual(['gable'])
    expect(next.parameters.filter((p) => p.target.to === 'element')).toEqual(own)
  })
  it('shows a conditional parameter when its controlling value is not a parameter', () => {
    const p = { key: 'pitch', when: { key: 'roof', is: ['gable'] } } as TemplateParameter
    expect(isVisible(p, { roof: 'gable' })).toBe(true)
    expect(isVisible(p, { roof: 'curved' })).toBe(false)
    expect(isVisible(p, {})).toBe(true)
  })
  it('puts the template and its limitations into the drawing notes', () => {
    const t = systemTemplate('sys-vertical-tank')!
    const m = modelFromTemplate(t, SETTINGS)
    const limits = designLimitations(m, t)
    expect(limits.length).toBeGreaterThan(1)
    const note = templateSheetNote(m, t)!
    expect(note).toContain('Vertical storage tank, cone roof')
    expect(note).toContain('not engineered values')
    for (const l of limits) expect(note).toContain(l)
    expect(templateSheetNote(newModel(null))).toBeNull()
  })
})

describe('save as template', () => {
  it('keeps a design without a shed exactly: no default shed, every element, the extras', () => {
    const t = systemTemplate('sys-fob')!
    let m = modelFromTemplate(t, SETTINGS, { values: { span: 24000 } })
    m = { ...m, elements: [...m.elements, { id: 'free1', name: 'Bracket', category: 'custom', layerId: 'ly-custom', visible: true, locked: false, metadata: {}, kind: 'box', position: [0, 0, 0], rotation: [0, 0, 0], size: [200, 200, 200] }], annotations: [{ id: 'n1', type: 'text', view: 'floor', layerId: 'ly-annotations', visible: true, locked: false, at: [0, 0], text: 'Note', size: 3, rotation: 0 }], layers: [...m.layers, { id: 'ly-dxf', name: 'DXF site', colour: '#000', visible: true, locked: false }] }
    const tpl = templateFromDesign(m, { id: 'tpl_t1', name: 'Our FOB', category: 'infrastructure', description: 'From a job', authorId: OWNER, sourceNumber: 'QF/DR/1' })
    expect(tpl.params).toBeNull()
    expect(tpl.elements.map((e) => e.id)).toEqual(m.elements.map((e) => e.id))
    expect(tpl.extras!.annotations).toHaveLength(1)
    expect(tpl.extras!.layers!.map((l) => l.id)).toEqual(['ly-dxf'])
    expect(tpl.basedOn).toEqual({ id: 'sys-fob', version: 1 })
    expect(tpl.parameters.map((p) => p.key)).toEqual(t.parameters.map((p) => p.key))
    expect(tpl.family).toBe('truss-bridge')
    // A design created from the new template regenerates the same geometry and keeps the extras.
    const again = modelFromTemplate(tpl, SETTINGS)
    expect(geometryFingerprint(generate(again))).toBe(geometryFingerprint(generate(m)))
    expect(again.annotations).toHaveLength(1)
    expect(again.layers.some((l) => l.id === 'ly-dxf')).toBe(true)
    expect(readSpan(again)).toBe(24000)
  })
  it('keeps the shed and derives ranges around its size', () => {
    const t = systemTemplate('tpl-industrial-shed')!
    const m = modelFromTemplate(t, SETTINGS, { values: { length: 36000 } })
    const tpl = templateFromDesign(m, { id: 'tpl_t2', name: 'Shed 36 m', category: 'sheds-warehouses', description: '', authorId: OWNER })
    expect(tpl.params!.length).toBe(36000)
    expect(tpl.ranges!.length[0]).toBeLessThan(36000)
    expect(tpl.ranges!.length[1]).toBeGreaterThan(36000)
    expect(tpl.parameters.find((p) => p.key === 'length')).toBeTruthy()
    expect(geometryFingerprint(generate(modelFromTemplate(tpl, SETTINGS)))).toBe(geometryFingerprint(generate(m)))
  })
})
const readSpan = (m: DesignModel) => {
  const e = m.elements.find((x) => x.id === 'main')
  return e?.kind === 'assembly' ? e.params.span : undefined
}

describe('explode and detach', () => {
  const at = (gen: Generated, id: string) => gen.parts.filter((p) => p.elementId === id)
  for (const fam of FAMILY_LIST) {
    it(`explodes a ${fam.label} into free elements with the same geometry`, () => {
      const el = newAssembly('asm', fam.id, [1000, 2000, 0])!
      const m = { ...newModel(null), elements: [{ ...el, rotation: [0, 0, 30] as [number, number, number] }] }
      const gen = generate(m)
      const before = at(gen, 'asm')
      expect(before.length).toBeGreaterThan(0)
      let n = 0
      const r = explodeAssembly(m, gen, 'asm', (k) => `${k}${n++}`)!
      expect(r.model.elements.some((e) => e.kind === 'assembly')).toBe(false)
      expect(r.ids).toHaveLength(before.length)
      expect(r.model.groups.map((g) => g.id)).toEqual([r.groupId])
      const after = generate(r.model).parts
      expect(shapes(after)).toEqual(shapes(before))
      // The exploded model survives the file format.
      const back = parseModel(exportDesign(r.model, { title: 'x', number: 'x' }))
      expect(back.ok).toBe(true)
    })
  }
  it('detaches shell parts as loft elements', () => {
    const t = systemTemplate('sys-vertical-tank')!
    const gen = generate(modelFromTemplate(t, SETTINGS))
    const shell = gen.parts.find((p) => p.shape.type === 'loft')!
    const el = elementFromPart(shell, 'x1')
    expect(el.kind).toBe('loft')
    const regenerated = generate({ ...newModel(null), elements: [el] }).parts
    expect(shapes(regenerated)).toEqual(shapes([shell]))
  })
})

describe('geometry fingerprint of revisions', () => {
  it('is stable for the same parameters and changes with the geometry', async () => {
    const t = systemTemplate('sys-stair-straight')!
    const a = generate(modelFromTemplate(t, SETTINGS))
    const b = generate(modelFromTemplate(t, SETTINGS))
    expect(await geometryHash(a)).toBe(await geometryHash(b))
    const noisy = { parts: a.parts.map((p) => (p.shape.type === 'member' ? { ...p, shape: { ...p.shape, start: p.shape.start.map((v) => v + 1e-7) as [number, number, number] } } : p)) }
    expect(await geometryHash(noisy)).toBe(await geometryHash(a))
    const c = generate(modelFromTemplate(t, SETTINGS, { values: { rise: 3200 } }))
    expect(await geometryHash(c)).not.toBe(await geometryHash(a))
  })
  it('is recorded on submission; release sets are blocked when the regenerated geometry differs', async () => {
    const t = systemTemplate('sys-stair-straight')!
    const model = modelFromTemplate(t, SETTINGS)
    const project = studio().createProject({ title: 'Stair', clientId: 'c01', category: t.category, templateId: t.id, templateVersion: 1, designerId: DESIGNER, reviewerId: 'u-sameer', summary: summarize(model), materialIds: [] }, DESIGNER)
    const rev = await submitRevision({ project, model, description: 'First issue', notes: '', actorId: DESIGNER, errors: 0 })
    expect(rev.geometryHash).toMatch(/^[0-9a-f]{64}$/)
    expect(await checkRevisionGeometry(rev)).toBe('same')
    // A generator change between review and release shows up as a different fingerprint.
    const drifted = { ...rev, geometryHash: '0'.repeat(64) }
    expect(await checkRevisionGeometry(drifted)).toBe('changed')
    await expect(generateDeliverable({ project, revision: drifted, options: { pdf: true, dxf: false, png: false, model: false, bundle: false }, watermark: 'clean', actorId: OWNER })).rejects.toThrow(GEOMETRY_CHANGED)
    expect(await checkRevisionGeometry({ ...rev, geometryHash: undefined })).toBe('unchecked')
    // The store enforces it too: a changed deliverable needs an administrator's reason.
    const d = { id: 'd1', projectId: project.id, revisionId: rev.id, revisionLabel: rev.label, title: 'x', files: [], watermark: 'clean' as const, createdAt: '', createdBy: OWNER, state: 'generated' as const, allowDownload: true, downloads: [], notes: [], geometry: 'changed' as const }
    expect(() => studio().addDeliverable(d, OWNER)).toThrow(/geometry differs/)
    expect(() => studio().addDeliverable(d, OWNER, 'short')).toThrow(/10 characters/)
    studio().addDeliverable(d, OWNER, 'Generator fix only moved bolt holes; checked by hand')
    expect(studio().deliverables[0]!.override?.reason).toMatch(/checked by hand/)
    expect(studio().activity.some((a) => /Changed geometry accepted without re-review/.test(a.message))).toBe(true)
  })
})

describe('project factory', () => {
  it('builds independent models: editing a design never touches the template', () => {
    const t = systemTemplate('tpl-warehouse')!
    const before = stableStringify(t)
    const m = modelFromTemplate(t, SETTINGS)
    m.elements[0]!.name = 'changed'
    if (m.structure) m.structure.length = 1
    expect(stableStringify(t)).toBe(before)
    expect(structureFromTemplate(t)!.length).toBe(t.params!.length)
    expect(structureFromTemplate(systemTemplate('sys-fob')!)).toBeNull()
  })
})
