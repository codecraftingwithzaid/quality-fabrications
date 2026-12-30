/**
 * Built-in template catalogue. Read-only and versioned with the code: new releases reach every
 * browser without a store migration. Company templates (store) with the same id take precedence.
 */
import type { DrawingTemplate, TemplateCategory } from '../types'
import { FACTORY_BUILDINGS, SHEDS_WAREHOUSES } from './buildings'
import { COMMERCIAL_ARCHITECTURAL, EQUIPMENT_UTILITIES } from './equipment-commercial'
import { ACCESS_SYSTEMS, SMALL_FABRICATION } from './fabrication-access'
import { ADVANCED_CUSTOM, INFRASTRUCTURE } from './infrastructure-advanced'
import { STORAGE_PLATFORMS, STRUCTURAL_STEEL } from './storage-structural'

export const CATALOGUE_BY_CATEGORY: Record<TemplateCategory, DrawingTemplate[]> = {
  'small-fabrication': SMALL_FABRICATION,
  'access-systems': ACCESS_SYSTEMS,
  'storage-platforms': STORAGE_PLATFORMS,
  'sheds-warehouses': SHEDS_WAREHOUSES,
  'structural-steel': STRUCTURAL_STEEL,
  'factory-buildings': FACTORY_BUILDINGS,
  'equipment-utilities': EQUIPMENT_UTILITIES,
  'commercial-architectural': COMMERCIAL_ARCHITECTURAL,
  infrastructure: INFRASTRUCTURE,
  'advanced-custom': ADVANCED_CUSTOM,
}
export const SYSTEM_TEMPLATES: readonly DrawingTemplate[] = Object.values(CATALOGUE_BY_CATEGORY).flat()
const byId = new Map(SYSTEM_TEMPLATES.map((t) => [t.id, t]))
export const systemTemplate = (id: string | undefined) => (id ? byId.get(id) : undefined)
export const isSystemTemplateId = (id: string) => byId.has(id)
