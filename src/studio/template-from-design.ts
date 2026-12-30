/**
 * Save as → Template: turns a design model into a company template draft. The design is copied as
 * it is: a design without a shed stays without one, every element is kept, and overrides,
 * annotations, custom layers, groups, views and the drawing scale travel in `extras`.
 */
import { findTemplate } from './library'
import { DEFAULT_LAYERS } from './model/constants'
import { getFamily } from './model/families'
import { generate } from './model/generate'
import type { DesignModel } from './model/types'
import { normalizeTemplate, rangesAround, shedFeatures, shedParameters, sizeClass } from './templates'
import type { DrawingTemplate, TemplateCategory } from './types'

export function templateFromDesign(model: DesignModel, opts: { id: string; name: string; category: TemplateCategory; description: string; authorId: string; sourceProjectId?: string; sourceNumber?: string; now?: string }): DrawingTemplate {
  const now = opts.now ?? new Date().toISOString()
  const s = model.structure ? structuredClone(model.structure) : null
  const elements = structuredClone(model.elements)
  const ids = new Set(elements.map((e) => e.id))
  const source = findTemplate(model.meta.templateId)
  // Parameters and checks of the source template keep working while their elements exist.
  const carried = (source?.parameters ?? []).filter((p) => p.target.to === 'element' && ids.has(p.target.element) && (p.alsoSets ?? []).every((x) => x.to !== 'element' || ids.has(x.element)))
  const rules = (source?.rules ?? []).filter((r) => ids.has(r.element ?? 'main'))
  const ranges = s ? rangesAround(s) : undefined
  const roofOptions = s ? [s.roof.type] : []
  const gen = generate(model)
  const features = [...new Set([...(s ? shedFeatures(s) : []), ...elements.flatMap((e) => (e.kind === 'assembly' ? (getFamily(e.family)?.features ?? []) : []))])]
  return normalizeTemplate({
    id: opts.id,
    name: opts.name,
    category: opts.category,
    description: opts.description,
    status: 'draft',
    version: 1,
    authorId: opts.authorId,
    createdAt: now,
    updatedAt: now,
    params: s,
    ranges,
    roofOptions,
    presets: {},
    configurations: [],
    elements,
    extras: {
      overrides: structuredClone(model.overrides),
      annotations: structuredClone(model.annotations),
      layers: structuredClone(model.layers.filter((l) => !DEFAULT_LAYERS.some((d) => d.id === l.id))),
      groups: structuredClone(model.groups),
      views: structuredClone(model.views),
      scale: model.setup.scale,
    },
    sourceProjectId: opts.sourceProjectId,
    origin: 'company',
    basedOn: source ? { id: source.id, version: model.meta.templateVersion ?? source.version } : undefined,
    parameters: [...(s && ranges ? shedParameters(ranges, roofOptions) : []), ...carried],
    scale: gen.parts.length ? sizeClass(gen.bounds) : 'small',
    features,
    components: source?.components ?? [],
    rules,
    docs: { summary: opts.description, uses: [], notes: [], limitations: source ? [...source.docs.limitations] : [] },
    support: source?.support === 'partial' ? 'partial' : 'functional',
    supportNote: source?.support === 'partial' ? source.supportNote : undefined,
    tags: source ? [...source.tags] : [],
    changelog: [{ version: 1, date: now, notes: opts.sourceNumber ? `Saved from ${opts.sourceNumber}.` : 'Saved from a design.' }],
  })
}
