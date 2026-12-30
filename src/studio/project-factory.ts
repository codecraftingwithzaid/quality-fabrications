import { uid } from '@/lib/utils'
import { deepMerge, defaultSheets, newModel } from './model/defaults'
import { generate } from './model/generate'
import type { DesignModel, Element, StructureParams } from './model/types'
import { modelDb, workKey } from './store/model-db'
import { summarize } from './store/seed'
import { useStudio, type NewProjectInput } from './store/studio-store'
import type { DrawingProject, DrawingTemplate, StudioSettings } from './types'

export function structureFromTemplate(t: DrawingTemplate, configurationId?: string): StructureParams {
  const cfg = t.configurations.find((c) => c.id === configurationId)
  return deepMerge(structuredClone(t.params), cfg?.patch)
}

export const cloneElements = (els: Element[]): Element[] => els.map((e) => ({ ...structuredClone(e), id: uid('el'), groupId: undefined }))

export function modelFromTemplate(t: DrawingTemplate | undefined, structure: StructureParams | null, settings: Pick<StudioSettings, 'defaultUnits' | 'defaultScale' | 'defaultSheetSize'>): DesignModel {
  const m = newModel(structure, { units: settings.defaultUnits, scale: settings.defaultScale, sheets: defaultSheets(settings.defaultSheetSize), templateId: t?.id, templateVersion: t?.version })
  return { ...m, elements: t ? cloneElements(t.elements) : [] }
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
