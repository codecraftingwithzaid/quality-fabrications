import { deepMerge, defaultSheets, newModel } from './model/defaults'
import { generate, structureContext, structureProblem } from './model/generate'
import { clamp } from './model/math'
import { STANDARD_SCALES } from './model/units'
import type { DesignModel, Element, ParamValue, StructureParams } from './model/types'
import { modelDb, workKey } from './store/model-db'
import { summarize } from './model/summary'
import { useStudio, type NewProjectInput } from './store/studio-store'
import { applyParameter } from './templates'
import type { DrawingProject, DrawingTemplate, StudioSettings } from './types'

export function structureFromTemplate(t: DrawingTemplate, configurationId?: string): StructureParams | null {
  if (!t.params) return null
  const cfg = t.configurations.find((c) => c.id === configurationId)
  return deepMerge(structuredClone(t.params), cfg?.patch)
}

/** Template elements copied into a new model. Ids are kept so parameter targets, groups and annotations still match. */
export const cloneElements = (els: Element[]): Element[] => els.map((e) => structuredClone(e))

type Settings = Pick<StudioSettings, 'defaultUnits' | 'defaultScale' | 'defaultSheetSize'>

/**
 * A new, independent design model from a template: the template content is copied (never shared),
 * then the configuration and the entered parameter values are applied through the parameter targets.
 */
export function modelFromTemplate(t: DrawingTemplate | undefined, settings: Settings, opts: { values?: Record<string, ParamValue>; configurationId?: string; structure?: StructureParams | null } = {}): DesignModel {
  const structure = opts.structure !== undefined ? opts.structure : t ? structureFromTemplate(t, opts.configurationId) : null
  const sheets = defaultSheets(t?.sheets?.size ?? settings.defaultSheetSize, t?.sheets?.views)
  let m = newModel(structure, { units: settings.defaultUnits, scale: settings.defaultScale, sheets, templateId: t?.id, templateVersion: t?.version })
  if (!t) return m
  m = { ...m, elements: cloneElements(t.elements) }
  const x = t.extras
  if (x) {
    m = {
      ...m,
      overrides: structuredClone(x.overrides ?? {}),
      annotations: structuredClone(x.annotations ?? []),
      groups: structuredClone(x.groups ?? []),
      layers: [...m.layers, ...structuredClone((x.layers ?? []).filter((l) => !m.layers.some((d) => d.id === l.id)))],
      views: { ...m.views, ...structuredClone(x.views ?? {}) },
      setup: x.scale ? { ...m.setup, scale: x.scale } : m.setup,
    }
  }
  const cfg = t.configurations.find((c) => c.id === opts.configurationId)
  const values = { ...(cfg?.values ?? {}), ...(opts.values ?? {}) }
  const before = m.structure
  for (const p of t.parameters) {
    const v = values[p.key]
    if (v !== undefined) m = applyParameter(m, p, v)
  }
  if (before && m.structure && m.structure !== before) m = fitOpenings(m, before).model
  return t.params ? m : fitViews(m, x?.scale)
}

/**
 * After a size change, openings and wall-hosted assemblies keep their relative position along the
 * wall and are narrowed or lowered when they would no longer fit. Returns the names that changed.
 */
export function fitOpenings(m: DesignModel, before: StructureParams): { model: DesignModel; changes: string[] } {
  const s = m.structure
  if (!s || structureProblem(s)) return { model: m, changes: [] }
  const ctx = structureContext(s)
  const along = (st: StructureParams, wall: string) => (wall === 'front' || wall === 'rear' ? st.width : st.length)
  const changes: string[] = []
  const elements = m.elements.map((e) => {
    if (e.kind === 'opening') {
      const L0 = along(before, e.wall)
      const L1 = along(s, e.wall)
      let offset = Math.abs(L1 - L0) > 1 && L0 > 0 ? (e.offset * L1) / L0 : e.offset
      const width = Math.min(e.width, Math.max(300, L1 - 400))
      offset = clamp(offset, width / 2 + 200, L1 - width / 2 - 200)
      const top = Math.min(ctx.wallTop(e.wall, offset - width / 2), ctx.wallTop(e.wall, offset + width / 2)) - 200
      let height = e.height
      let sill = e.sill
      if (sill + height > top) {
        sill = Math.max(0, Math.min(sill, top - 300))
        height = Math.max(300, top - sill)
      }
      const moved = Math.abs(offset - e.offset) > 0.5 || width !== e.width || height !== e.height || sill !== e.sill
      if (!moved) return e
      if (Math.abs(width - e.width) > 0.5 || Math.abs(height - e.height) > 0.5 || Math.abs(sill - e.sill) > 0.5) changes.push(e.name)
      return { ...e, offset: Math.round(offset), width: Math.round(width), height: Math.round(height), sill: Math.round(sill) }
    }
    if (e.kind === 'assembly' && e.host) {
      const L0 = along(before, e.host.wall)
      const L1 = along(s, e.host.wall)
      if (Math.abs(L1 - L0) < 1 || L0 <= 0) return e
      return { ...e, host: { ...e.host, offset: Math.round((e.host.offset * L1) / L0) } }
    }
    return e
  })
  return { model: { ...m, elements }, changes }
}

/** Section line, detail window and drawing scale for designs without a shed, from the generated size. */
export function fitViews(m: DesignModel, fixedScale?: number): DesignModel {
  const g = generate(m)
  if (!g.parts.length) return m
  const { min, max } = g.bounds
  const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - Math.min(0, min[2]))
  const scale = fixedScale ?? STANDARD_SCALES.find((s) => size / s <= 250) ?? 1000
  const cy = (min[1] + max[1]) / 2
  return {
    ...m,
    setup: { ...m.setup, scale, boundary: { enabled: false, min: [min[0] - 2000, min[1] - 2000], max: [max[0] + 2000, max[1] + 2000] } },
    views: { ...m.views, sectionY: Math.round(cy), floorCut: Math.min(1200, Math.max(300, (max[2] - min[2]) / 2)), detail: { parent: 'section', center: [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2], size: [Math.max(800, size / 4), Math.max(600, size / 5)] } },
  }
}

export function materialIdsOf(model: DesignModel) {
  return [...new Set(generate(model).parts.flatMap((p) => [p.materialId, p.finishId]).filter((x): x is string => !!x))]
}

/** Creates the project record and stores its first working model in IndexedDB. */
export async function createProjectWithModel(input: Omit<NewProjectInput, 'summary' | 'materialIds'>, model: DesignModel, actorId: string): Promise<DrawingProject> {
  const project = useStudio.getState().createProject({ ...input, summary: summarize(model), materialIds: materialIdsOf(model) }, actorId)
  await modelDb.put(workKey(project.id), { model, savedAt: new Date().toISOString(), savedBy: actorId })
  return project
}
