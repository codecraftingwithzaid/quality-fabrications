import type { DisplayUnit, Element, PartCategory, Profile, RoofType, SheetSize, StructureParams, ViewKey } from './model/types'

/* ------------------------------------------------------------------ Roles */
export const STUDIO_ROLES = ['studio_admin', 'designer', 'reviewer', 'sales', 'viewer'] as const
export type StudioRole = (typeof STUDIO_ROLES)[number]

/* -------------------------------------------------------------- Templates */
export const TEMPLATE_CATEGORIES = ['industrial-shed', 'warehouse', 'factory', 'steel-structure', 'commercial-shed', 'parking-shed', 'agricultural-shed', 'workshop', 'storage', 'custom'] as const
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]
export type TemplateStatus = 'draft' | 'published' | 'archived'
export type Range = [number, number]
export interface TemplateRanges {
  length: Range
  width: Range
  eaveHeight: Range
  bays: Range
  pitch: Range
}
export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? (T[K] extends unknown[] ? T[K] : DeepPartial<T[K]>) : T[K] }
export interface TemplateConfiguration {
  id: string
  name: string
  description: string
  patch: DeepPartial<StructureParams>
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
  params: StructureParams
  ranges: TemplateRanges
  roofOptions: RoofType[]
  /** Component presets the template was built from (for traceability). */
  presets: Partial<Record<'column' | 'rafter' | 'purlin' | 'girt' | 'bracing', string>>
  configurations: TemplateConfiguration[]
  /** Default components (doors, platforms…). */
  elements: Element[]
  sourceProjectId?: string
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
export type ParamValue = number | string | boolean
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
export const MATERIAL_CATEGORIES = ['mild-steel', 'stainless-steel', 'galvanised-steel', 'aluminium', 'roofing-sheet', 'wall-panel', 'glass', 'concrete', 'coating'] as const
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
}

export type { PartCategory }
