import type { DesignModel, DisplayUnit, Element, ParamValue, PartCategory, Profile, RoofType, SheetSize, StructureParams, ViewKey } from './model/types'
import type { Feature, StructureType } from './model/families/types'

/* ------------------------------------------------------------------ Roles */
export const STUDIO_ROLES = ['studio_admin', 'designer', 'reviewer', 'sales', 'viewer'] as const
export type StudioRole = (typeof STUDIO_ROLES)[number]

/* -------------------------------------------------------------- Templates */
export const TEMPLATE_CATEGORIES = ['small-fabrication', 'access-systems', 'storage-platforms', 'sheds-warehouses', 'structural-steel', 'factory-buildings', 'equipment-utilities', 'commercial-architectural', 'infrastructure', 'advanced-custom'] as const
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]
/** Store version 1 categories, mapped when old data is read. */
export const LEGACY_CATEGORY_MAP: Record<string, TemplateCategory> = {
  'industrial-shed': 'sheds-warehouses', warehouse: 'sheds-warehouses', 'commercial-shed': 'sheds-warehouses', 'parking-shed': 'sheds-warehouses', 'agricultural-shed': 'sheds-warehouses', storage: 'sheds-warehouses',
  factory: 'factory-buildings', workshop: 'factory-buildings', 'steel-structure': 'structural-steel', custom: 'advanced-custom',
}
export const toCategory = (c: string | undefined): TemplateCategory => (TEMPLATE_CATEGORIES as readonly string[]).includes(c ?? '') ? (c as TemplateCategory) : LEGACY_CATEGORY_MAP[c ?? ''] ?? 'advanced-custom'
export type TemplateStatus = 'draft' | 'published' | 'archived'
/** functional: fully generated and tested. partial: generated, with a stated feature missing. catalogue: listed only. */
export type TemplateSupport = 'functional' | 'partial' | 'catalogue'
/** Size class of the default design: component < 2.5 m, small < 10 m, medium < 40 m, large beyond. */
export const TEMPLATE_SCALES = ['component', 'small', 'medium', 'large'] as const
export type TemplateScale = (typeof TEMPLATE_SCALES)[number]
export type Range = [number, number]
export interface TemplateRanges {
  length: Range
  width: Range
  eaveHeight: Range
  bays: Range
  pitch: Range
}
export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? (T[K] extends unknown[] ? T[K] : DeepPartial<T[K]>) : T[K] }
/** Where a template parameter writes: a path in the shed parameters, or in one of the template elements. */
export type ParamTarget = { to: 'structure'; path: string } | { to: 'element'; element: string; path: string; scale?: number; offset?: number }
export interface TemplateParameter {
  key: string
  label: string
  group: string
  kind: 'length' | 'angle' | 'count' | 'number' | 'choice' | 'boolean'
  target: ParamTarget
  /** The same value is also written here (with an optional linear mapping). */
  alsoSets?: ParamTarget[]
  /** Sizes the template was prepared for: values outside are allowed but flagged. */
  range?: Range
  /** Geometric limits: values outside are rejected. */
  limit?: Range
  step?: number
  unit?: 'mm' | 'm'
  options?: { value: string; label: string }[]
  help?: string
  when?: { key: string; is: ParamValue[] }
}
/** Template check on a parameter or a measured metric. Guidance only, never a structural or code check. */
export interface TemplateRule {
  id: string
  /** Metric reported by the family (riser, rule, slope…) of the given element, or a parameter key. */
  metric?: string
  param?: string
  element?: string
  min?: number
  max?: number
  severity: 'warning' | 'info'
  message: string
}
export interface TemplateDocs {
  summary: string
  uses: string[]
  notes: string[]
  limitations: string[]
}
export interface TemplateConfiguration {
  id: string
  name: string
  description: string
  patch: DeepPartial<StructureParams>
  /** Template parameter values (by key) for family-based templates. */
  values?: Record<string, ParamValue>
}
/** Model content beyond the structure and elements that a template carries (saved from a project). */
export interface TemplateExtras {
  overrides?: DesignModel['overrides']
  annotations?: DesignModel['annotations']
  layers?: DesignModel['layers']
  groups?: DesignModel['groups']
  views?: Partial<DesignModel['views']>
  scale?: number
}
export interface DrawingTemplate {
  id: string
  name: string
  category: TemplateCategory
  description: string
  status: TemplateStatus
  version: number
  authorId: string
  createdAt: string
  updatedAt: string
  publishedAt?: string
  /** Shed parameters, or null when the template is built from elements and assemblies only. */
  params: StructureParams | null
  /** Shed ranges (store version 1 and shed templates). New templates use the parameters list. */
  ranges?: TemplateRanges
  roofOptions: RoofType[]
  /** Component presets the template was built from (for traceability). */
  presets: Partial<Record<'column' | 'rafter' | 'purlin' | 'girt' | 'bracing', string>>
  configurations: TemplateConfiguration[]
  /** Default components and parametric assemblies (openings, platforms, stairs, racks…). */
  elements: Element[]
  extras?: TemplateExtras
  sourceProjectId?: string
  origin: 'system' | 'company'
  basedOn?: { id: string; version: number }
  /** Primary generator: shed, free (no parametric part) or a family id. */
  family: string
  parameters: TemplateParameter[]
  scale: TemplateScale
  structureType: StructureType
  features: Feature[]
  /** Component library categories the template works with. */
  components: PresetCategory[]
  rules: TemplateRule[]
  docs: TemplateDocs
  support: TemplateSupport
  supportNote?: string
  sheets?: { size: SheetSize; views: ViewKey[] }
  featured?: boolean
  tags: string[]
  changelog: { version: number; date: string; notes: string }[]
}

/* --------------------------------------------------------------- Projects */
export const WORKFLOW_STATUSES = ['draft', 'in_progress', 'awaiting_review', 'changes_requested', 'approved', 'delivered', 'archived'] as const
export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number]
/** Lifecycle shown to users. Quoted / Awaiting payment / Paid are derived from linked commercial records. */
export const LIFECYCLE = ['draft', 'in_progress', 'awaiting_review', 'changes_requested', 'approved', 'quoted', 'awaiting_payment', 'paid', 'delivered', 'archived'] as const
export type EffectiveStatus = (typeof LIFECYCLE)[number]

export interface ProjectSummary {
  length: number
  width: number
  height: number
  roof: RoofType | 'none'
  bays: number
  parts: number
  errors: number
  warnings: number
}
export interface StudioAttachment {
  id: string
  name: string
  size: number
  mime: string
  key: string
  uploadedAt: string
  uploadedBy: string
}
export interface DrawingProject {
  id: string
  number: string
  title: string
  clientId: string
  businessProjectId?: string
  designerId: string
  reviewerId?: string
  category: TemplateCategory
  templateId?: string
  templateVersion?: number
  description: string
  internalNotes: string
  customerNotes: string
  dueDate?: string
  status: WorkflowStatus
  archivedFrom?: WorkflowStatus
  summary: ProjectSummary
  materialIds: string[]
  attachments: StudioAttachment[]
  createdAt: string
  createdBy: string
  updatedAt: string
  lastEditedBy?: string
  modelSavedAt?: string
  approvedAt?: string
  deliveredAt?: string
  /** Revision the current working copy started from, once an approved revision is re-opened. */
  workingFrom?: string
}

/* ------------------------------------------------------------- Components */
export const PRESET_CATEGORIES = [
  'column', 'beam', 'rafter', 'truss', 'purlin', 'girt', 'bracing', 'base-plate', 'connection-plate', 'stiffener',
  'roof-gable', 'roof-mono', 'roof-curved', 'roof-sheet', 'roof-panel', 'skylight', 'gutter', 'downpipe',
  'wall-panel', 'door', 'shutter', 'window', 'vent', 'louver', 'partition',
  'anchor-bolt', 'foundation', 'stair', 'platform', 'handrail', 'ladder', 'walkway',
] as const
export type PresetCategory = (typeof PRESET_CATEGORIES)[number]
export type { ParamValue }
export interface ParamRule {
  min?: number
  max?: number
}
export interface ComponentPreset {
  id: string
  category: PresetCategory
  name: string
  description: string
  params: Record<string, ParamValue>
  profile?: Profile
  materialId?: string
  rules: Record<string, ParamRule>
  metadata: Record<string, string>
  status: 'active' | 'archived'
  updatedAt: string
}

/* -------------------------------------------------------------- Materials */
export const MATERIAL_CATEGORIES = ['mild-steel', 'stainless-steel', 'galvanised-steel', 'aluminium', 'roofing-sheet', 'wall-panel', 'glass', 'concrete', 'coating', 'other'] as const
export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number]
export const FINISHES = ['matte', 'satin', 'gloss', 'metallic', 'brushed', 'galvanised', 'painted', 'translucent'] as const
export type Finish = (typeof FINISHES)[number]
export const TEXTURES = ['none', 'trapezoidal', 'corrugated', 'brushed', 'spangle', 'checker', 'concrete'] as const
export type Texture = (typeof TEXTURES)[number]
export const PRICE_UNITS = ['kg', 'm', 'm2', 'm3', 'nos'] as const
export type PriceUnit = (typeof PRICE_UNITS)[number]
export interface StudioMaterial {
  id: string
  name: string
  category: MaterialCategory
  description: string
  /** Engineering data: only values entered by the user. No grades or strengths are assumed. */
  engineering: { density?: number; thickness?: number; properties: { label: string; value: string }[] }
  /** Appearance only. Never used for calculations. */
  visual: { colour: string; finish: Finish; texture: Texture; roughness: number; metalness: number; opacity: number }
  price?: { amount: number; unit: PriceUnit }
  status: 'active' | 'archived'
  updatedAt: string
}

/* --------------------------------------------------------------- Packages */
export type PackageTier = 'concept' | 'standard' | 'premium' | 'custom'
export interface DrawingPackage {
  id: string
  tier: PackageTier
  name: string
  description: string
  contents: string[]
  views: ViewKey[]
  illustrations: number
  includedRevisions: number
  sheetSize: SheetSize
  pricing: { mode: 'fixed' | 'custom'; price: number; revisionCharge: number; rushPct: number; taxPct: number; validityDays: number }
  deliverables: { pdf: boolean; dxf: boolean; images: boolean; model: boolean }
  status: 'active' | 'archived'
  order: number
}
export interface OrderLine {
  id: string
  kind: 'package' | 'revision' | 'rush' | 'custom'
  label: string
  description: string
  qty: number
  rate: number
}
export interface DrawingOrder {
  id: string
  projectId: string
  packageId: string
  packageName: string
  lines: OrderLine[]
  extraRevisions: number
  rush: boolean
  discountPct: number
  taxPct: number
  validUntil: string
  notes: string
  status: 'draft' | 'approved' | 'cancelled'
  approvedBy?: string
  approvedAt?: string
  quotationId?: string
  invoiceId?: string
  createdAt: string
  createdBy: string
  updatedAt: string
}

/* ----------------------------------------------------------- Deliverables */
export type FileKind = 'pdf' | 'svg' | 'png' | 'dxf' | 'json' | 'stl' | 'glb' | 'zip' | 'csv'
export interface DeliverableFile {
  key: string
  name: string
  size: number
  mime: string
  kind: FileKind
}
export type WatermarkMode = 'preview' | 'clean' | 'company'
export interface Deliverable {
  id: string
  projectId: string
  revisionId?: string
  revisionLabel: string
  title: string
  files: DeliverableFile[]
  watermark: WatermarkMode
  createdAt: string
  createdBy: string
  state: 'generated' | 'released' | 'revoked'
  releasedAt?: string
  releasedBy?: string
  expiresAt?: string
  allowDownload: boolean
  recipient?: string
  override?: { by: string; reason: string; at: string }
  /** Regenerated geometry compared with the fingerprint recorded when the revision was submitted. */
  geometry?: 'same' | 'changed' | 'unchecked'
  downloads: { at: string; by: string; file: string }[]
  notes: { id: string; at: string; by: string; body: string }[]
  documentId?: string
}

/* ------------------------------------------------------------- Revisions */
export interface Revision {
  id: string
  projectId: string
  index: number
  label: string
  description: string
  notes: string
  authorId: string
  createdAt: string
  status: 'submitted' | 'approved' | 'changes_requested' | 'superseded'
  snapshotKey: string
  hash: string
  /** Fingerprint of the geometry generated at submission (absent on revisions from before the check existed). */
  geometryHash?: string
  summary: ProjectSummary
  reviewerId?: string
  reviewedAt?: string
  reviewComment?: string
  delivered?: boolean
}
export interface Review {
  id: string
  projectId: string
  revisionId: string
  reviewerId: string
  decision: 'approved' | 'changes_requested'
  comment: string
  at: string
  validation: { errors: number; warnings: number }
}
export interface ModelVersion {
  id: string
  projectId: string
  n: number
  key: string
  savedAt: string
  savedBy: string
  label: string
  kind: 'manual' | 'restore' | 'import'
}
export type ActivityKind = 'project' | 'model' | 'revision' | 'review' | 'order' | 'deliverable' | 'template' | 'library' | 'settings' | 'access'
export interface StudioActivity {
  id: string
  at: string
  actorId?: string
  projectId?: string
  kind: ActivityKind
  message: string
  link?: string
}

/* --------------------------------------------------------------- Settings */
export interface StudioSettings {
  numberPrefix: string
  revisionScheme: 'letters' | 'numbers'
  defaultUnits: DisplayUnit
  defaultSheetSize: SheetSize
  defaultScale: number
  sacCode: string
  titleBlock: { showLogo: boolean; logo?: string; logoPx?: [number, number]; notes: string[] }
  watermark: { lines: string[]; opacity: number; angle: number; mode: 'tile' | 'single'; showLogo: boolean; paidPolicy: 'none' | 'company' | 'keep'; size: number }
  rules: { enabled: boolean; maxBaySpacing: number; maxPurlinSpacing: number; maxGirtSpacing: number; minPitch: number; maxPitch: number; maxEaveHeight: number; maxSpan: number; requireDifferentReviewer: boolean }
  delivery: { requirePayment: boolean; requireApproval: boolean; expiryDays: number; allowOverride: boolean }
  access: Record<string, StudioRole | 'none'>
  /** Template library: administrator overrides of the featured flag. */
  library?: { featured: Record<string, boolean> }
}

export type { PartCategory }
