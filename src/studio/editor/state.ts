import * as React from 'react'
import { autoDims, partLookup, userDims, type DimGeom } from '../model/dimensions'
import { generate } from '../model/generate'
import { buildSnapIndex, type SnapIndex } from '../model/snap'
import { validateModel } from '../model/validate'
import { projectView, projectionOf, viewGrids, type Prim, type ViewGridLine } from '../model/views'
import type { DesignModel, Element, Generated, Issue, Part, ViewKey } from '../model/types'
import { useEditor } from '../store/editor-store'
import { useTemplateLibrary } from '../library'
import { useStudio } from '../store/studio-store'

/* Single-entry caches shared by every component, so the model regenerates once per change. */
let genCache: { s: unknown; e: unknown; o: unknown; gen: Generated } | null = null
export function generateCached(model: DesignModel): Generated {
  if (genCache && genCache.s === model.structure && genCache.e === model.elements && genCache.o === model.overrides) return genCache.gen
  const gen = generate(model)
  genCache = { s: model.structure, e: model.elements, o: model.overrides, gen }
  return gen
}

export function useGenerated(): Generated | null {
  const model = useEditor((s) => s.model)
  return React.useMemo(() => (model ? generateCached(model) : null), [model?.structure, model?.elements, model?.overrides]) // eslint-disable-line react-hooks/exhaustive-deps
}

export function useHiddenLayers() {
  const layers = useEditor((s) => s.model?.layers)
  return React.useMemo(() => new Set((layers ?? []).filter((l) => !l.visible).map((l) => l.id)), [layers])
}
export function useLockedLayers() {
  const layers = useEditor((s) => s.model?.layers)
  return React.useMemo(() => new Set((layers ?? []).filter((l) => l.locked).map((l) => l.id)), [layers])
}

export interface ViewData {
  prims: Prim[]
  grids: ViewGridLine[]
  dims: DimGeom[]
  snap: SnapIndex
}
const viewCache = new Map<ViewKey, { key: unknown[]; data: ViewData }>()
export function useViewData(view: ViewKey): ViewData | null {
  const model = useEditor((s) => s.model)
  const gen = useGenerated()
  const hidden = useHiddenLayers()
  return React.useMemo(() => {
    if (!model || !gen) return null
    const key = [gen, model.views, model.annotations, model.setup.scale, hidden, model.elements]
    const hit = viewCache.get(view)
    if (hit && hit.key.length === key.length && hit.key.every((k, i) => k === key[i])) return hit.data
    const prims = projectView(gen, model, view, { hiddenLayers: hidden })
    const ext = Math.max(1500, model.setup.scale * 14)
    const grids = viewGrids(gen, model, view, ext)
    const dimsHidden = hidden.has('ly-dimensions')
    const look = partLookup(gen)
    const dims = dimsHidden ? [] : [...autoDims(gen, model, view), ...userDims(model, gen, view, look)]
    const pk = projectionOf(view, model)
    const snap = buildSnapIndex(prims, gen, pk, grids.flatMap((g) => [g.a, g.b]))
    const data = { prims, grids, dims, snap }
    viewCache.set(view, { key, data })
    return data
  }, [model, gen, hidden, view])
}

export function useValidation(): Issue[] {
  const model = useEditor((s) => s.model)
  const gen = useGenerated()
  const materials = useStudio((s) => s.materials)
  const rules = useStudio((s) => s.settings.rules)
  const { byId } = useTemplateLibrary()
  const template = model?.meta.templateId ? byId.get(model.meta.templateId) : undefined
  return React.useMemo(() => {
    if (!model || !gen) return []
    return validateModel(model, gen, { materials: new Map(materials.map((m) => [m.id, m.status])), rules, ranges: template?.ranges, template })
  }, [model, gen, materials, rules, template])
}

/** Resolved selection: elements, generated parts and annotations. */
export function useSelectionInfo() {
  const model = useEditor((s) => s.model)
  const selection = useEditor((s) => s.selection)
  const gen = useGenerated()
  return React.useMemo(() => {
    const elements: Element[] = []
    const parts: Part[] = []
    const annotations: DesignModel['annotations'] = []
    if (!model || !gen) return { elements, parts, annotations, ids: selection }
    const byPart = new Map(gen.parts.map((p) => [p.id, p]))
    for (const id of selection) {
      const el = model.elements.find((e) => e.id === id)
      if (el) {
        elements.push(el)
        continue
      }
      const an = model.annotations.find((a) => a.id === id)
      if (an) {
        annotations.push(an)
        continue
      }
      const part = byPart.get(id)
      if (part) parts.push(part)
    }
    return { elements, parts, annotations, ids: selection }
  }, [model, selection, gen])
}
