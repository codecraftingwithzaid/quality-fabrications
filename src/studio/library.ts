/**
 * The template library as users see it: built-in templates from the catalogue merged with company
 * templates from the store (a company record with the same id replaces the built-in one).
 * Recently used is computed from projects; favourites and featured overrides come from the store.
 */
import * as React from 'react'
import { SYSTEM_TEMPLATES } from './catalogue'
import { useStudio } from './store/studio-store'
import { normalizeTemplate } from './templates'
import type { DrawingProject, DrawingTemplate, StudioSettings } from './types'

export function mergeLibrary(company: readonly Partial<DrawingTemplate>[]): DrawingTemplate[] {
  const own = company.map((t) => normalizeTemplate(t as DrawingTemplate))
  const ids = new Set(own.map((t) => t.id))
  return [...SYSTEM_TEMPLATES.filter((t) => !ids.has(t.id)), ...own]
}

let cacheKey: unknown = null
let cacheValue: DrawingTemplate[] = []
/** Library list outside React (actions, factories). */
export function libraryNow(): DrawingTemplate[] {
  const company = useStudio.getState().templates
  if (cacheKey !== company) {
    cacheKey = company
    cacheValue = mergeLibrary(company)
  }
  return cacheValue
}
export const findTemplate = (id: string | undefined) => (id ? libraryNow().find((t) => t.id === id) : undefined)

export function useTemplateLibrary() {
  const company = useStudio((s) => s.templates)
  return React.useMemo(() => {
    const all = mergeLibrary(company)
    return { all, byId: new Map(all.map((t) => [t.id, t])) }
  }, [company])
}

export const isFeatured = (t: DrawingTemplate, settings: Pick<StudioSettings, 'library'>) => settings.library?.featured?.[t.id] ?? !!t.featured
export const canCreateFrom = (t: DrawingTemplate) => t.status === 'published' && t.support !== 'catalogue'

/** Templates the member created projects from, most recent first. */
export function recentTemplateIds(projects: DrawingProject[], userId: string, n = 8) {
  const out: string[] = []
  for (const p of [...projects].filter((x) => x.createdBy === userId && x.templateId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    if (!out.includes(p.templateId!)) out.push(p.templateId!)
    if (out.length >= n) break
  }
  return out
}

export function useFavourites(userId: string) {
  const prefs = useStudio((s) => s.prefs)
  return React.useMemo(() => new Set(prefs?.[userId]?.favourites ?? []), [prefs, userId])
}
