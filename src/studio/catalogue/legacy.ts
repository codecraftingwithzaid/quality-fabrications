import { SHED_LIMITATIONS, shedFeatures, shedParameters } from '../templates'
import { LEGACY_CATEGORY_MAP, type DrawingTemplate, type TemplateScale } from '../types'
import { LEGACY_SEED_TIME, legacySeedTemplates, type LEGACY_TEMPLATE_IDS } from './legacy-seeds'

export * from './legacy-seeds'

/**
 * Built-in version of a store version 1 template: identical structure, elements, ranges and
 * configurations, with the library fields added.
 */
export function legacyTemplate(id: (typeof LEGACY_TEMPLATE_IDS)[number], extra: { uses: string[]; scale: TemplateScale; featured?: boolean; limitations?: string[] }): DrawingTemplate {
  const t = legacySeedTemplates().find((x) => x.id === id)
  if (!t) throw new Error(`Unknown legacy template ${id}`)
  return {
    ...t,
    category: LEGACY_CATEGORY_MAP[t.category] ?? 'advanced-custom',
    origin: 'system',
    family: 'shed',
    parameters: shedParameters(t.ranges, t.roofOptions),
    scale: extra.scale,
    structureType: 'building',
    features: shedFeatures(t.params),
    components: ['column', 'rafter', 'purlin', 'girt', 'bracing', 'roof-sheet', 'wall-panel', 'door', 'shutter', 'window', 'louver', 'gutter'],
    rules: [],
    docs: { summary: t.description, uses: extra.uses, notes: [], limitations: [...(extra.limitations ?? []), ...SHED_LIMITATIONS] },
    support: 'functional',
    featured: extra.featured,
    tags: [],
    changelog: [{ version: 1, date: LEGACY_SEED_TIME, notes: 'Seeded with the first Design Studio release.' }],
  }
}
