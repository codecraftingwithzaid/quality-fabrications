/**
 * Design Studio model. Pure, serialisable data: no rendering objects, meshes or screenshots.
 * Units are millimetres and degrees. Axes: X = span (width), Y = length, Z = up.
 * The same model drives the 2D views, the 3D viewport, schedules and drawing sheets.
 */
export type V2 = [number, number]
export type V3 = [number, number, number]

/** 2 added parametric assembly elements (template library). Version 1 files load unchanged. */
export const SCHEMA_VERSION = 2

/* ------------------------------------------------------------------ Views */
export const VIEW_KEYS = ['floor', 'top', 'front', 'rear', 'left', 'right', 'section', 'detail'] as const
export type ViewKey = (typeof VIEW_KEYS)[number]
export type ProjectionKey = Exclude<ViewKey, 'detail'> | 'iso'

/* --------------------------------------------------------------- Profiles */
export const PROFILE_SHAPES = ['I', 'C', 'Z', 'RHS', 'CHS', 'L', 'FLAT', 'ROD'] as const
export type ProfileShape = (typeof PROFILE_SHAPES)[number]
/**
 * Conceptual section used for geometry only. d = depth (diameter for CHS/ROD), b = width,
 * t = web or wall thickness, tf = flange thickness, lip = lip length for lipped C/Z.
 * Nothing here implies a grade, capacity or design adequacy.
 */
export interface Profile {
  shape: ProfileShape
  d: number
  b: number
  t: number
  tf?: number
  lip?: number
}

/* ------------------------------------------------------- Part categories */
export const PART_CATEGORIES = [
  'column', 'rafter', 'truss', 'beam', 'purlin', 'girt', 'bracing', 'eave-strut',
  'base-plate', 'connection-plate', 'stiffener', 'anchor-bolt', 'foundation',
  'roof-sheet', 'skylight', 'gutter', 'downpipe', 'wall-panel',
  'door', 'shutter', 'window', 'vent', 'louver', 'partition',
  'stair', 'platform', 'handrail', 'ladder', 'walkway', 'custom',
  'plate', 'shell', 'infill', 'accessory',
] as const
export type PartCategory = (typeof PART_CATEGORIES)[number]

/* ------------------------------------------------------ Structure params */
export type RoofType = 'gable' | 'mono' | 'curved' | 'flat'
export type FrameSystem = 'portal' | 'truss'
export type WallSide = 'front' | 'rear' | 'left' | 'right'
export type CladdingMode = 'full' | 'partial' | 'none'
export type BracingPattern = 'end-bays' | 'alternate' | 'all'

export interface StructureParams {
  kind: 'shed'
  /** Along Y. */
  length: number
  /** Span along X. */
  width: number
  /** Top of column / underside of truss at the eave (low side for mono-slope). */
  eaveHeight: number
  bays: number
  roof: { type: RoofType; pitch: number; rise: number; overhang: number; segments: number }
  frame: { system: FrameSystem; column: Profile; rafter: Profile; trussDepth: number; trussPanels: number; chord: Profile; web: Profile }
  endWalls: { posts: number; post: Profile }
  purlins: { spacing: number; profile: Profile }
  girts: { spacing: number; profile: Profile; sides: boolean; ends: boolean }
  bracing: { roof: boolean; walls: boolean; pattern: BracingPattern; profile: Profile }
  basePlate: { length: number; width: number; thickness: number }
  anchorBolts: { enabled: boolean; diameter: number; length: number }
  foundations: { enabled: boolean; length: number; width: number; depth: number }
  cladding: { roof: boolean; walls: CladdingMode; wallHeight: number; profileDepth: number }
  skylights: { enabled: boolean; everyNthBay: number; width: number }
  gutters: { enabled: boolean; downpipesPerSide: number; width: number; depth: number }
  materials: { steel: string; secondary: string; roof: string; wall: string; skylight: string; concrete: string; bolts: string; finish?: string }
  /** Equal spans across the width (default 1). Gable and flat roofs only. */
  spans?: number
  /** Crane runway on brackets along both side walls (geometry only; the crane is not modelled). */
  crane?: CraneParams
}
export interface CraneParams {
  enabled: boolean
  /** Top of runway girder above floor. */
  railLevel: number
  girder: Profile
  /** Girder centreline inside the column centreline. */
  offset: number
}

/* --------------------------------------------------------------- Elements */
export const ELEMENT_KINDS = ['member', 'arc', 'box', 'cylinder', 'prism', 'opening', 'stair', 'platform', 'ladder', 'handrail', 'walkway', 'assembly', 'loft'] as const
export type ElementKind = (typeof ELEMENT_KINDS)[number]
export type OpeningType = 'door' | 'shutter' | 'window' | 'vent' | 'louver'

interface ElementBase {
  id: string
  name: string
  category: PartCategory
  layerId: string
  materialId?: string
  finishId?: string
  /** Display colour override (visual only). */
  colour?: string
  visible: boolean
  locked: boolean
  groupId?: string
  presetId?: string
  metadata: Record<string, string>
}
export interface MemberElement extends ElementBase { kind: 'member'; start: V3; end: V3; profile: Profile; roll: number }
/** Curved member in the local XY plane of (position, rotation). */
export interface ArcElement extends ElementBase { kind: 'arc'; position: V3; rotation: V3; radius: number; startAngle: number; endAngle: number; profile: Profile; segments: number }
/** position = centre of the bottom face. */
export interface BoxElement extends ElementBase { kind: 'box'; position: V3; rotation: V3; size: V3 }
/** position = centre of the base; axis = local Z. */
export interface CylinderElement extends ElementBase { kind: 'cylinder'; position: V3; rotation: V3; radius: number; height: number }
/** Outline in local XY, extruded along local Z. */
export interface PrismElement extends ElementBase { kind: 'prism'; position: V3; rotation: V3; outline: V2[]; height: number }
/** Hosted on a wall. offset = centre of the opening along the wall axis (X for front/rear, Y for left/right). */
export interface OpeningElement extends ElementBase { kind: 'opening'; type: OpeningType; wall: WallSide; offset: number; width: number; height: number; sill: number }
/** Rises along local +X from position (bottom nosing centre). */
export interface StairElement extends ElementBase { kind: 'stair'; position: V3; rotation: V3; width: number; rise: number; going: number; maxRiser: number; handrails: boolean }
/** position = centre of the deck footprint at ground; deck top at `height`. */
export interface PlatformElement extends ElementBase { kind: 'platform'; position: V3; rotation: V3; size: V2; height: number; deck: number; handrailSides: ('n' | 's' | 'e' | 'w')[] }
export interface LadderElement extends ElementBase { kind: 'ladder'; position: V3; rotation: V3; height: number; width: number; rungSpacing: number }
export interface HandrailElement extends ElementBase { kind: 'handrail'; start: V3; end: V3; height: number; postSpacing: number }
export interface WalkwayElement extends ElementBase { kind: 'walkway'; start: V3; end: V3; width: number; handrails: boolean }

/** Ruled solid or shell between two polygons (cones, hoppers, tank shells), usually from an exploded assembly. */
export interface LoftElement extends ElementBase { kind: 'loft'; position: V3; rotation: V3; bottom: V2[]; top: V2[]; height: number; wall?: number; open?: boolean }

export type ParamValue = number | string | boolean
export type FamilyParams = Record<string, ParamValue | Profile>
/**
 * Instance of a parametric family (stair, rack, tank…). The family generator turns the parameters
 * into parts in local coordinates; position and rotation place them. With a host it follows a shed
 * wall: local X runs along the wall, local Y points out of the building.
 */
export interface AssemblyElement extends ElementBase {
  kind: 'assembly'
  family: string
  familyVersion: number
  position: V3
  rotation: V3
  params: FamilyParams
  host?: { wall: WallSide; offset: number; elevation: number }
}

export type Element =
  | MemberElement | ArcElement | BoxElement | CylinderElement | PrismElement | OpeningElement
  | StairElement | PlatformElement | LadderElement | HandrailElement | WalkwayElement | AssemblyElement | LoftElement

/* ------------------------------------------------------------ Annotations */
/** A point in view coordinates, optionally tied to model geometry (associative). */
export interface Anchor {
  pt: V2
  ref?: { id: string; handle: string }
}
interface AnnotationBase {
  id: string
  view: ViewKey
  layerId: string
  visible: boolean
  locked: boolean
}
export interface LinearDim extends AnnotationBase { type: 'dim-linear'; a: Anchor; b: Anchor; offset: number; orient: 'h' | 'v' | 'aligned' }
export interface AngularDim extends AnnotationBase { type: 'dim-angular'; vertex: Anchor; a: Anchor; b: Anchor; radius: number }
export interface RadialDim extends AnnotationBase { type: 'dim-radial'; target: string; mode: 'radius' | 'diameter'; angle: number }
/** size = text height in paper millimetres at the drawing scale. */
export interface TextNote extends AnnotationBase { type: 'text'; at: V2; text: string; size: number; rotation: number }
export interface Leader extends AnnotationBase { type: 'leader'; tip: V2; at: V2; text: string }
export interface Callout extends AnnotationBase { type: 'callout'; tip: V2; at: V2; label: string; text: string }
export type Annotation = LinearDim | AngularDim | RadialDim | TextNote | Leader | Callout

/* ----------------------------------------------------------------- Layers */
export interface Layer {
  id: string
  name: string
  colour: string
  visible: boolean
  locked: boolean
  system?: boolean
}

/* ----------------------------------------------------------------- Sheets */
export const SHEET_SIZES = ['A4', 'A3', 'A2'] as const
export type SheetSize = (typeof SHEET_SIZES)[number]
export type ViewportKind = 'view' | 'illustration' | 'schedule' | 'notes' | 'index'
export interface SheetViewport {
  id: string
  kind: ViewportKind
  view?: ViewKey
  /** Scale denominator (100 = 1:100). 0 = largest standard scale that fits. */
  scale: number
  title?: string
}
export type SheetLayout = '1' | '2h' | '2v' | '3' | '4'
export interface SheetDef {
  id: string
  number: string
  title: string
  size: SheetSize
  orientation: 'landscape' | 'portrait'
  layout: SheetLayout
  viewports: SheetViewport[]
}

/* ------------------------------------------------------------------ Model */
export type DisplayUnit = 'mm' | 'm' | 'ft-in'

export interface PartOverride {
  hidden?: boolean
  locked?: boolean
  materialId?: string
  finishId?: string
  colour?: string
  profile?: Profile
  layerId?: string
  note?: string
  /** Replaced by a free element; the generated part is suppressed. */
  detached?: boolean
}

export interface DesignModel {
  schema: typeof SCHEMA_VERSION
  units: { display: DisplayUnit; decimals: number }
  setup: {
    /** Default drawing scale denominator. */
    scale: number
    /** Plot / drawing boundary in plan (XY). */
    boundary: { enabled: boolean; min: V2; max: V2 }
    workElevation: number
  }
  structure: StructureParams | null
  overrides: Record<string, PartOverride>
  elements: Element[]
  groups: { id: string; name: string }[]
  annotations: Annotation[]
  layers: Layer[]
  views: {
    floorCut: number
    sectionY: number
    /** Detail region in the parent view (view coordinates). */
    detail: { parent: Exclude<ViewKey, 'detail'>; center: V2; size: V2 }
    autoDims: boolean
  }
  sheets: SheetDef[]
  meta: { templateId?: string; templateVersion?: number; createdAt: string; updatedAt: string }
}

/* -------------------------------------------------------- Generated parts */
export type PartShape =
  | { type: 'member'; start: V3; end: V3; profile: Profile; roll: number }
  | { type: 'box'; center: V3; size: V3; rotation: V3 }
  | { type: 'cylinder'; start: V3; end: V3; radius: number }
  | { type: 'prism'; origin: V3; rotation: V3; outline: V2[]; height: number }
  /**
   * Ruled solid between two parallel polygons with the same vertex count (local XY at z = 0 and
   * z = height): cones, frustums, pyramids, hoppers. With wall > 0 it is a shell of that thickness;
   * open leaves the end faces out.
   */
  | { type: 'loft'; origin: V3; rotation: V3; bottom: V2[]; top: V2[]; height: number; wall?: number; open?: boolean }

export interface Part {
  id: string
  source: 'structure' | 'element'
  elementId?: string
  category: PartCategory
  label: string
  shape: PartShape
  materialId: string
  finishId?: string
  colour?: string
  layerId: string
  hidden: boolean
  locked: boolean
  meta: Record<string, string | number>
  /** Parameters that drive this part (shown as "Driven by" in the properties panel). */
  driven?: string[]
}

export interface GridLine {
  label: string
  pos: number
}

export interface KeyValues {
  eave: number
  ridge: number
  bay: number
  frames: number
  slopeLength: number
  purlinsPerSlope: number
  girtLevels: number
  roofArea: number
  wallArea: number
  columnHeights: [number, number]
}

export type IssueSeverity = 'error' | 'warning' | 'info'
export type IssueCategory = 'geometry' | 'configuration' | 'rules' | 'references'
export interface Issue {
  id: string
  severity: IssueSeverity
  category: IssueCategory
  message: string
  targets: string[]
  hint?: string
}

/** Dimension hint from a family, in model coordinates. Values are measured when drawn. */
export interface DimHint {
  a: V3
  b: V3
  side: 1 | -1
  level: number
}
export interface AssemblyInfo {
  family: string
  metrics: Record<string, number>
  dims: DimHint[]
  attached: boolean
}

export interface Generated {
  parts: Part[]
  grids: { x: GridLine[]; y: GridLine[] }
  key: KeyValues | null
  bounds: { min: V3; max: V3 }
  issues: Issue[]
  /** Per assembly element: metrics and dimension hints measured from its geometry. */
  assemblies?: Record<string, AssemblyInfo>
}
