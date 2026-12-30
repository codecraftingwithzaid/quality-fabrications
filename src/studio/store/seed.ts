import type { CompanyProfile } from '@/data/types'
import { isoDaysAgo, dateKeyDaysFromToday } from '@/lib/dates'
import { deepMerge, defaultStructure } from '../model/defaults'
import { generate, LAYER, MAT } from '../model/generate'
import { issueCounts } from '../model/validate'
import type { Element, OpeningElement, Profile, StructureParams } from '../model/types'
import type { ComponentPreset, DeepPartial, DrawingPackage, DrawingProject, DrawingTemplate, ProjectSummary, StudioMaterial, StudioSettings, TemplateRanges } from '../types'

const T0 = '2026-11-02T06:30:00.000Z'

/* -------------------------------------------------------------- Materials */
const mat = (id: string, name: string, category: StudioMaterial['category'], description: string, engineering: Partial<StudioMaterial['engineering']>, visual: Partial<StudioMaterial['visual']>): StudioMaterial => ({
  id,
  name,
  category,
  description,
  engineering: { properties: [], ...engineering },
  visual: { colour: '#8a8f96', finish: 'matte', texture: 'none', roughness: 0.6, metalness: 0.3, opacity: 1, ...visual },
  status: 'active',
  updatedAt: T0,
})
export function seedMaterials(): StudioMaterial[] {
  return [
    mat(MAT.steel, 'Mild steel — grey primer', 'mild-steel', 'Structural mild steel shown with a grey shop primer.', { density: 7850 }, { colour: '#6f757d', finish: 'painted', roughness: 0.55, metalness: 0.35 }),
    mat('mat-ms-redoxide', 'Mild steel — red oxide primer', 'mild-steel', 'Mild steel shown with red oxide primer.', { density: 7850 }, { colour: '#8c3b2b', finish: 'painted', roughness: 0.75, metalness: 0.2 }),
    mat('mat-checker', 'Chequered plate', 'mild-steel', 'Mild steel floor plate with a raised pattern.', { density: 7850 }, { colour: '#7b8087', finish: 'metallic', texture: 'checker', roughness: 0.45, metalness: 0.7 }),
    mat(MAT.galv, 'Galvanised steel', 'galvanised-steel', 'Hot-dip galvanised secondary steel and fixings.', { density: 7850 }, { colour: '#b8bec5', finish: 'galvanised', texture: 'spangle', roughness: 0.35, metalness: 0.85 }),
    mat('mat-ss', 'Stainless steel — brushed', 'stainless-steel', 'Stainless steel with a brushed finish.', { density: 7930 }, { colour: '#c9cdd2', finish: 'brushed', texture: 'brushed', roughness: 0.3, metalness: 0.95 }),
    mat(MAT.alu, 'Aluminium — mill finish', 'aluminium', 'Aluminium frames and louvres.', { density: 2700 }, { colour: '#d4d7db', finish: 'metallic', roughness: 0.35, metalness: 0.9 }),
    mat(MAT.roof, 'Colour-coated roofing sheet', 'roofing-sheet', 'Profiled colour-coated steel roofing sheet.', { density: 7850, thickness: 0.5 }, { colour: '#9e3a2e', finish: 'satin', texture: 'trapezoidal', roughness: 0.5, metalness: 0.3 }),
    mat('mat-roof-galvalume', 'Bare Galvalume roofing sheet', 'roofing-sheet', 'Profiled aluminium-zinc coated roofing sheet.', { density: 7850, thickness: 0.5 }, { colour: '#c3c7cc', finish: 'metallic', texture: 'trapezoidal', roughness: 0.35, metalness: 0.8 }),
    mat(MAT.skylight, 'Polycarbonate skylight sheet', 'roofing-sheet', 'Translucent profiled polycarbonate sheet.', { density: 1200, thickness: 2 }, { colour: '#dfeef5', finish: 'translucent', roughness: 0.2, metalness: 0, opacity: 0.45 }),
    mat(MAT.wall, 'Colour-coated wall sheet', 'wall-panel', 'Profiled colour-coated steel wall cladding.', { density: 7850, thickness: 0.45 }, { colour: '#d9dee3', finish: 'satin', texture: 'trapezoidal', roughness: 0.5, metalness: 0.25 }),
    mat('mat-wall-sandwich', 'Insulated sandwich panel', 'wall-panel', 'Insulated panel. Enter the supplier density and thickness before using weights.', {}, { colour: '#e8eaec', finish: 'matte', roughness: 0.7, metalness: 0.1 }),
    mat(MAT.glass, 'Clear float glass', 'glass', 'Clear glass for windows.', { density: 2500, thickness: 6 }, { colour: '#a9c8d8', finish: 'translucent', roughness: 0.05, metalness: 0, opacity: 0.3 }),
    mat(MAT.concrete, 'Concrete (plain)', 'concrete', 'Conceptual foundations and plinths. No grade is implied.', { density: 2400 }, { colour: '#a8a6a1', finish: 'matte', texture: 'concrete', roughness: 0.9, metalness: 0 }),
    mat('mat-coat-epoxy', 'Epoxy primer + PU finish', 'coating', 'Protective paint system (appearance only).', {}, { colour: '#5d636b', finish: 'gloss', roughness: 0.25, metalness: 0.2 }),
    mat('mat-coat-hdg', 'Hot-dip galvanising', 'coating', 'Galvanised appearance for steel members.', {}, { colour: '#aeb4bb', finish: 'galvanised', texture: 'spangle', roughness: 0.35, metalness: 0.85 }),
  ]
}

/* ------------------------------------------------------------- Components */
const I = (d: number, b: number, t: number, tf: number): Profile => ({ shape: 'I', d, b, t, tf })
const C = (d: number, b: number, t: number, lip?: number, tf?: number): Profile => ({ shape: 'C', d, b, t, lip, tf })
const pre = (id: string, category: ComponentPreset['category'], name: string, description: string, params: ComponentPreset['params'] = {}, extra: Partial<ComponentPreset> = {}): ComponentPreset => ({ id, category, name, description, params, rules: {}, metadata: {}, status: 'active', updatedAt: T0, ...extra })
export function seedComponents(): ComponentPreset[] {
  return [
    pre('cp-col-400', 'column', 'Column I 400×180', 'Main portal column section (indicative).', {}, { profile: I(400, 180, 8, 12), materialId: MAT.steel }),
    pre('cp-col-600', 'column', 'Column I 600×220', 'Heavier column section for wide spans (indicative).', {}, { profile: I(600, 220, 10, 16), materialId: MAT.steel }),
    pre('cp-col-rhs', 'column', 'Column RHS 200×200×8', 'Box column for canopies and light frames.', {}, { profile: { shape: 'RHS', d: 200, b: 200, t: 8 }, materialId: MAT.steel }),
    pre('cp-beam-250', 'beam', 'Beam I 250×125', 'General beam section.', {}, { profile: I(250, 125, 6, 9), materialId: MAT.steel }),
    pre('cp-beam-c200', 'beam', 'Beam C 200×75', 'Channel beam for platforms and trimmers.', {}, { profile: C(200, 75, 6, undefined, 9), materialId: MAT.steel }),
    pre('cp-raf-350', 'rafter', 'Rafter I 350×160', 'Portal rafter section (indicative).', {}, { profile: I(350, 160, 7, 11), materialId: MAT.steel }),
    pre('cp-raf-550', 'rafter', 'Rafter I 550×200', 'Rafter for wide spans (indicative).', {}, { profile: I(550, 200, 9, 14), materialId: MAT.steel }),
    pre('cp-truss-chord', 'truss', 'Truss chord C 150×75', 'Top and bottom chord member.', { role: 'chord' }, { profile: C(150, 75, 5.7, undefined, 9), materialId: MAT.steel }),
    pre('cp-truss-web', 'truss', 'Truss web L 65×65×6', 'Web member (verticals and diagonals).', { role: 'web' }, { profile: { shape: 'L', d: 65, b: 65, t: 6 }, materialId: MAT.steel }),
    pre('cp-pur-200', 'purlin', 'Purlin C 200×65×20×2.0', 'Cold-formed lipped channel purlin.', {}, { profile: C(200, 65, 2, 20), materialId: MAT.galv }),
    pre('cp-pur-z200', 'purlin', 'Purlin Z 200×65×2.5', 'Cold-formed Z purlin.', {}, { profile: { shape: 'Z', d: 200, b: 65, t: 2.5 }, materialId: MAT.galv }),
    pre('cp-girt-150', 'girt', 'Girt C 150×65×20×2.0', 'Cold-formed lipped channel girt.', {}, { profile: C(150, 65, 2, 20), materialId: MAT.galv }),
    pre('cp-brace-rod', 'bracing', 'Rod bracing Ø20', 'Round bar cross bracing.', {}, { profile: { shape: 'ROD', d: 20, b: 20, t: 20 }, materialId: MAT.galv }),
    pre('cp-brace-angle', 'bracing', 'Angle bracing L 50×50×6', 'Angle cross bracing.', {}, { profile: { shape: 'L', d: 50, b: 50, t: 6 }, materialId: MAT.galv }),
    pre('cp-bp-500', 'base-plate', 'Base plate 500×300×20', 'Column base plate.', { length: 500, width: 300, thickness: 20 }, { materialId: MAT.steel }),
    pre('cp-bp-700', 'base-plate', 'Base plate 700×400×25', 'Base plate for heavy columns.', { length: 700, width: 400, thickness: 25 }, { materialId: MAT.steel }),
    pre('cp-plate-250', 'connection-plate', 'Connection plate 250×150×12', 'Gusset / end plate.', { length: 250, width: 150, thickness: 12 }, { materialId: MAT.steel }),
    pre('cp-stiff-140', 'stiffener', 'Stiffener 140×100×10', 'Web stiffener plate.', { length: 140, width: 100, thickness: 10 }, { materialId: MAT.steel }),
    pre('cp-roof-gable', 'roof-gable', 'Gable roof 10°', 'Symmetric two-slope roof.', { pitch: 10, overhang: 600 }),
    pre('cp-roof-gable15', 'roof-gable', 'Gable roof 15°', 'Steeper two-slope roof.', { pitch: 15, overhang: 600 }),
    pre('cp-roof-mono', 'roof-mono', 'Mono-slope roof 5°', 'Single-slope roof.', { pitch: 5, overhang: 600 }),
    pre('cp-roof-curved', 'roof-curved', 'Curved roof, 2.5 m rise', 'Circular arched roof.', { rise: 2500, overhang: 500, segments: 12 }),
    pre('cp-sheet-cc', 'roof-sheet', 'Roof sheet, trapezoidal 0.5 mm', 'Colour-coated profiled roof sheet.', { profileDepth: 28 }, { materialId: MAT.roof }),
    pre('cp-sheet-gl', 'roof-sheet', 'Roof sheet, Galvalume 0.5 mm', 'Bare Galvalume profiled sheet.', { profileDepth: 28 }, { materialId: 'mat-roof-galvalume' }),
    pre('cp-panel-50', 'roof-panel', 'Insulated roof panel 50 mm', 'Sandwich roof panel.', { profileDepth: 50 }, { materialId: 'mat-wall-sandwich' }),
    pre('cp-sky', 'skylight', 'Polycarbonate skylight strip', 'Translucent strip in selected bays.', { width: 1100, everyNthBay: 2 }, { materialId: MAT.skylight }),
    pre('cp-gutter', 'gutter', 'Eave gutter 300×200', 'Box gutter at the eave.', { width: 300, depth: 200 }, { materialId: MAT.galv }),
    pre('cp-downpipe', 'downpipe', 'Downpipes Ø100, 3 per side', 'Rainwater downpipes.', { perSide: 3 }, { materialId: MAT.galv }),
    pre('cp-wall-cc', 'wall-panel', 'Wall sheet, trapezoidal 0.45 mm', 'Colour-coated wall cladding.', { profileDepth: 28 }, { materialId: MAT.wall }),
    pre('cp-wall-sandwich', 'wall-panel', 'Insulated wall panel 50 mm', 'Sandwich wall panel.', { profileDepth: 50 }, { materialId: 'mat-wall-sandwich' }),
    pre('cp-door', 'door', 'Personnel door 1.0 × 2.1 m', 'Single steel door.', { width: 1000, height: 2100, sill: 0 }, { materialId: MAT.galv }),
    pre('cp-door-double', 'door', 'Double door 2.0 × 2.4 m', 'Double-leaf steel door.', { width: 2000, height: 2400, sill: 0 }, { materialId: MAT.galv }),
    pre('cp-shutter', 'shutter', 'Rolling shutter 4.0 × 4.5 m', 'Rolling steel shutter with hood.', { width: 4000, height: 4500, sill: 0 }, { materialId: MAT.galv }),
    pre('cp-shutter-l', 'shutter', 'Rolling shutter 5.0 × 6.0 m', 'Large rolling shutter for trucks.', { width: 5000, height: 6000, sill: 0 }, { materialId: MAT.galv }),
    pre('cp-window', 'window', 'Window 1.5 × 1.2 m', 'Aluminium framed window.', { width: 1500, height: 1200, sill: 1200 }, { materialId: MAT.alu }),
    pre('cp-vent', 'vent', 'Ventilation opening 1.0 × 0.6 m', 'Framed opening for ventilation.', { width: 1000, height: 600, sill: 5000 }, { materialId: MAT.alu }),
    pre('cp-louver', 'louver', 'Louver 1.2 × 0.9 m', 'Fixed aluminium louver.', { width: 1200, height: 900, sill: 4500 }, { materialId: MAT.alu }),
    pre('cp-partition', 'partition', 'Partition wall 100 mm × 3 m', 'Internal partition.', { length: 4000, thickness: 100, height: 3000 }, { materialId: 'mat-wall-sandwich' }),
    pre('cp-anchor', 'anchor-bolt', 'Anchor bolts M24 × 600', 'Cast-in anchor bolts (4 per base plate).', { diameter: 24, length: 600 }, { materialId: MAT.galv }),
    pre('cp-fdn', 'foundation', 'Pad 1.5 × 1.5 × 0.9 m (conceptual)', 'Indicative pad size for drawings only. Not designed.', { length: 1500, width: 1500, depth: 900 }, { materialId: MAT.concrete }),
    pre('cp-stair', 'stair', 'Staircase 1.0 m wide, 3.0 m rise', 'Steel stair with handrails.', { width: 1000, rise: 3000, going: 250, maxRiser: 180, handrails: true }, { materialId: MAT.steel }),
    pre('cp-platform', 'platform', 'Platform 6 × 4 m at 3.0 m', 'Mezzanine / work platform.', { length: 6000, width: 4000, height: 3000, deck: 8 }, { materialId: 'mat-checker' }),
    pre('cp-handrail', 'handrail', 'Handrail 1.1 m', 'Two-rail handrail with posts.', { length: 3000, height: 1100, postSpacing: 1500 }, { materialId: MAT.steel }),
    pre('cp-ladder', 'ladder', 'Cat ladder 0.45 m wide', 'Fixed access ladder.', { height: 4000, width: 450, rungSpacing: 300 }, { materialId: MAT.steel }),
    pre('cp-walkway', 'walkway', 'Walkway 0.9 m wide', 'Access walkway with handrails.', { length: 6000, width: 900, handrails: true }, { materialId: 'mat-checker' }),
  ]
}

/* -------------------------------------------------------------- Templates */
const opening = (id: string, type: OpeningElement['type'], wall: OpeningElement['wall'], offset: number, width: number, height: number, sill = 0, name?: string): OpeningElement => ({
  id, name: name ?? `${type === 'shutter' ? 'Rolling shutter' : type === 'door' ? 'Door' : type === 'window' ? 'Window' : type === 'louver' ? 'Louver' : 'Vent'}`, category: type, layerId: LAYER.openings, visible: true, locked: false, metadata: {}, kind: 'opening', type, wall, offset, width, height, sill,
})
const ranges = (length: [number, number], width: [number, number], eaveHeight: [number, number], bays: [number, number], pitch: [number, number]): TemplateRanges => ({ length, width, eaveHeight, bays, pitch })
const CLOSED = { id: 'cfg-closed', name: 'Closed', description: 'Full height wall cladding on all sides.', patch: { cladding: { walls: 'full' as const }, girts: { sides: true, ends: true } } }
const OPEN = { id: 'cfg-open', name: 'Open sided', description: 'Roof only, no wall cladding or girts.', patch: { cladding: { walls: 'none' as const }, girts: { sides: false, ends: false }, bracing: { walls: true } } }
const PARTIAL = { id: 'cfg-partial', name: 'Partial walls', description: 'Wall cladding up to 3 m.', patch: { cladding: { walls: 'partial' as const, wallHeight: 3000 } } }

const tpl = (id: string, name: string, category: DrawingTemplate['category'], description: string, patch: DeepPartial<StructureParams>, r: TemplateRanges, elements: Element[] = [], extra: Partial<DrawingTemplate> = {}): DrawingTemplate => ({
  id,
  name,
  category,
  description,
  status: 'published',
  version: 1,
  authorId: 'u-vikram',
  createdAt: T0,
  updatedAt: T0,
  publishedAt: T0,
  params: deepMerge(defaultStructure(), patch),
  ranges: r,
  roofOptions: ['gable', 'mono'],
  presets: { column: 'cp-col-400', rafter: 'cp-raf-350', purlin: 'cp-pur-200', girt: 'cp-girt-150', bracing: 'cp-brace-rod' },
  configurations: [CLOSED, OPEN, PARTIAL],
  elements,
  ...extra,
})
export function seedTemplates(): DrawingTemplate[] {
  return [
    tpl('tpl-industrial-shed', 'Industrial shed — portal frame', 'industrial-shed', 'Portal frame shed with gable roof, girts, bracing and full cladding. Reference size 30 × 15 × 8 m.', {}, ranges([12000, 90000], [8000, 36000], [4000, 14000], [2, 15], [5, 20]), [opening('tpl-is-sh1', 'shutter', 'front', 7500, 4000, 4500)]),
    tpl('tpl-warehouse', 'Warehouse — 60 × 30 m', 'warehouse', 'Wide-span warehouse with skylights and truck shutters.', { length: 60000, width: 30000, eaveHeight: 10000, bays: 8, roof: { pitch: 6 }, frame: { column: I(600, 220, 10, 16), rafter: I(550, 200, 9, 14) }, endWalls: { posts: 4 }, purlins: { spacing: 1500 }, skylights: { enabled: true }, gutters: { downpipesPerSide: 6 }, basePlate: { length: 700, width: 400, thickness: 25 }, foundations: { length: 2000, width: 2000, depth: 1000 } }, ranges([30000, 150000], [18000, 60000], [6000, 16000], [4, 20], [3, 12]), [opening('tpl-wh-sh1', 'shutter', 'front', 9000, 5000, 6000), opening('tpl-wh-sh2', 'shutter', 'front', 21000, 5000, 6000), opening('tpl-wh-d1', 'door', 'left', 11250, 1000, 2100)]),
    tpl('tpl-factory', 'Factory building with skylights', 'factory', 'Production hall with skylight strips, windows and a main shutter.', { length: 48000, width: 24000, eaveHeight: 9000, bays: 8, roof: { pitch: 8 }, frame: { column: I(500, 200, 9, 14), rafter: I(450, 180, 8, 12) }, endWalls: { posts: 3 }, skylights: { enabled: true, everyNthBay: 2 } }, ranges([24000, 120000], [12000, 45000], [5000, 14000], [4, 20], [5, 15]), [opening('tpl-f-sh1', 'shutter', 'front', 9000, 5000, 5500), opening('tpl-f-w1', 'window', 'left', 9000, 1500, 1200, 1200), opening('tpl-f-w2', 'window', 'left', 21000, 1500, 1200, 1200), opening('tpl-f-w3', 'window', 'left', 33000, 1500, 1200, 1200)]),
    tpl('tpl-steel-structure', 'Steel truss structure', 'steel-structure', 'Truss roof on columns for long spans with light members.', { length: 36000, width: 18000, eaveHeight: 7000, bays: 6, roof: { pitch: 12 }, frame: { system: 'truss', trussDepth: 900, trussPanels: 10 }, endWalls: { posts: 2 } }, ranges([18000, 90000], [12000, 40000], [4000, 12000], [3, 15], [8, 20]), [], { roofOptions: ['gable', 'mono', 'curved'] }),
    tpl('tpl-commercial-shed', 'Commercial shed — mono-slope', 'commercial-shed', 'Mono-slope shed for showrooms and retail sheds.', { length: 20000, width: 12000, eaveHeight: 5000, bays: 4, roof: { type: 'mono', pitch: 5 }, endWalls: { posts: 1 }, frame: { column: I(300, 150, 7, 10), rafter: I(300, 150, 7, 10) }, gutters: { downpipesPerSide: 2 } }, ranges([8000, 40000], [6000, 18000], [3000, 8000], [2, 8], [3, 10]), [opening('tpl-cs-d1', 'door', 'front', 3000, 2000, 2400, 0, 'Entrance door'), opening('tpl-cs-w1', 'window', 'left', 7500, 2000, 1500, 1000), opening('tpl-cs-w2', 'window', 'left', 12500, 2000, 1500, 1000)], { roofOptions: ['mono', 'gable'] }),
    tpl('tpl-parking-shed', 'Parking shed', 'parking-shed', 'Open-sided mono-slope parking canopy.', { length: 25000, width: 6000, eaveHeight: 3000, bays: 5, roof: { type: 'mono', pitch: 5, overhang: 400 }, endWalls: { posts: 0 }, frame: { column: { shape: 'RHS', d: 200, b: 200, t: 8 }, rafter: I(250, 125, 6, 9) }, cladding: { walls: 'none' }, girts: { sides: false, ends: false }, bracing: { walls: false }, basePlate: { length: 350, width: 350, thickness: 16 }, foundations: { length: 1000, width: 1000, depth: 800 }, gutters: { downpipesPerSide: 3 } }, ranges([6000, 60000], [4500, 12000], [2400, 4500], [1, 15], [3, 10]), [], { roofOptions: ['mono', 'gable'], configurations: [OPEN] }),
    tpl('tpl-agricultural-shed', 'Agricultural shed — curved roof', 'agricultural-shed', 'Curved roof shed with low walls for farm storage.', { length: 30000, width: 12000, eaveHeight: 5000, bays: 6, roof: { type: 'curved', rise: 2000, overhang: 500 }, cladding: { walls: 'partial', wallHeight: 1500 }, endWalls: { posts: 1 }, frame: { column: I(300, 150, 7, 10), rafter: I(300, 150, 7, 10) } }, ranges([12000, 60000], [8000, 24000], [3000, 8000], [3, 15], [0, 0]), [], { roofOptions: ['curved', 'gable'], configurations: [PARTIAL, OPEN, CLOSED] }),
    tpl('tpl-workshop', 'Workshop with mezzanine', 'workshop', 'Compact workshop with a steel mezzanine and stair.', { length: 18000, width: 12000, eaveHeight: 6000, bays: 3, roof: { pitch: 15 }, endWalls: { posts: 1 }, frame: { column: I(350, 170, 8, 11), rafter: I(300, 150, 7, 10) } }, ranges([9000, 36000], [8000, 20000], [4500, 9000], [2, 8], [8, 20]), [
      opening('tpl-ws-sh1', 'shutter', 'front', 3000, 3500, 4000),
      { id: 'tpl-ws-pl', name: 'Mezzanine platform', category: 'platform', layerId: LAYER.components, visible: true, locked: false, metadata: {}, presetId: 'cp-platform', materialId: 'mat-checker', kind: 'platform', position: [9000, 14500, 0], rotation: [0, 0, 0], size: [5000, 4000], height: 3000, deck: 8, handrailSides: ['n', 'e', 'w'] },
      { id: 'tpl-ws-st', name: 'Mezzanine stair', category: 'stair', layerId: LAYER.components, visible: true, locked: false, metadata: {}, presetId: 'cp-stair', kind: 'stair', position: [7200, 8500, 0], rotation: [0, 0, 90], width: 1000, rise: 3000, going: 250, maxRiser: 180, handrails: true },
    ]),
    tpl('tpl-storage', 'Storage structure', 'storage', 'Closed storage shed with a single shutter.', { length: 24000, width: 10000, eaveHeight: 5000, bays: 4, roof: { pitch: 10 }, endWalls: { posts: 1 }, frame: { column: I(300, 150, 7, 10), rafter: I(300, 150, 7, 10) } }, ranges([9000, 48000], [6000, 18000], [3000, 8000], [2, 10], [5, 18]), [opening('tpl-st-sh1', 'shutter', 'front', 2500, 3500, 4000)]),
    tpl('tpl-custom', 'Custom structure — blank frame', 'custom', 'Bare two-bay frame to start a custom design.', { length: 12000, width: 8000, eaveHeight: 4500, bays: 2, endWalls: { posts: 0 }, frame: { column: I(250, 125, 6, 9), rafter: I(250, 125, 6, 9) }, cladding: { roof: false, walls: 'none' }, girts: { sides: false, ends: false }, gutters: { enabled: false } }, ranges([3000, 120000], [3000, 60000], [2400, 20000], [1, 40], [0, 45]), [], { roofOptions: ['gable', 'mono', 'curved', 'flat'], configurations: [] }),
  ]
}

/* --------------------------------------------------------------- Packages */
export function seedPackages(): DrawingPackage[] {
  const base = { sheetSize: 'A3' as const, status: 'active' as const }
  return [
    { ...base, id: 'pkg-concept', tier: 'concept', order: 1, name: 'Concept Illustration', description: 'A quick visual of the proposed structure for budgeting and approvals.', contents: ['Isometric illustration', 'Floor plan and front elevation with key dimensions', 'One revision included'], views: ['floor', 'front'], illustrations: 1, includedRevisions: 1, pricing: { mode: 'fixed', price: 5000, revisionCharge: 1500, rushPct: 25, taxPct: 18, validityDays: 15 }, deliverables: { pdf: true, dxf: false, images: true, model: false } },
    { ...base, id: 'pkg-standard', tier: 'standard', order: 2, name: 'Standard Drawing', description: 'General arrangement drawings with plans, elevations and a section.', contents: ['Floor plan and roof plan', 'Four elevations', 'Typical cross-section', 'Component schedule', 'Two revisions included'], views: ['floor', 'top', 'front', 'rear', 'left', 'right', 'section'], illustrations: 1, includedRevisions: 2, pricing: { mode: 'fixed', price: 15000, revisionCharge: 2500, rushPct: 25, taxPct: 18, validityDays: 15 }, deliverables: { pdf: true, dxf: true, images: true, model: false } },
    { ...base, id: 'pkg-premium', tier: 'premium', order: 3, name: 'Premium Drawing', description: 'Full drawing set with details, schedules and the 3D model files.', contents: ['Everything in Standard', 'Detail view', 'DXF and 3D model files (STL, GLB)', 'Three revisions included'], views: ['floor', 'top', 'front', 'rear', 'left', 'right', 'section', 'detail'], illustrations: 1, includedRevisions: 3, pricing: { mode: 'fixed', price: 35000, revisionCharge: 4000, rushPct: 30, taxPct: 18, validityDays: 15 }, deliverables: { pdf: true, dxf: true, images: true, model: true } },
    { ...base, id: 'pkg-custom', tier: 'custom', order: 4, name: 'Custom Engineering Package', description: 'Scope and price agreed per project.', contents: ['Scope agreed with the customer', 'Drawing set as required', 'Revisions as agreed'], views: ['floor', 'top', 'front', 'rear', 'left', 'right', 'section', 'detail'], illustrations: 1, includedRevisions: 3, pricing: { mode: 'custom', price: 0, revisionCharge: 5000, rushPct: 30, taxPct: 18, validityDays: 30 }, deliverables: { pdf: true, dxf: true, images: true, model: true } },
  ]
}

/* --------------------------------------------------------------- Settings */
export function seedSettings(company: Pick<CompanyProfile, 'name' | 'quotationPrefix'>): StudioSettings {
  const root = (company.quotationPrefix || 'DR').split('/')[0] || 'DR'
  return {
    numberPrefix: `${root}/DR`,
    revisionScheme: 'letters',
    defaultUnits: 'mm',
    defaultSheetSize: 'A3',
    defaultScale: 100,
    sacCode: '',
    titleBlock: {
      showLogo: true,
      notes: [
        'All dimensions are in millimetres unless noted otherwise.',
        'Do not scale from this drawing. Work to the stated dimensions.',
        'Conceptual design prepared from the client brief. Member sizes shown are indicative and have not been structurally designed.',
        'Structural, connection and foundation design must be carried out and certified by a qualified structural engineer before fabrication or construction.',
        'Grid lines are at member centrelines.',
        'Verify all dimensions on site before fabrication.',
      ],
    },
    watermark: { lines: [company.name.toUpperCase(), 'CONCEPT PREVIEW', 'NOT FOR CONSTRUCTION'], opacity: 0.14, angle: -30, mode: 'tile', showLogo: true, paidPolicy: 'none', size: 9 },
    rules: { enabled: true, maxBaySpacing: 9000, maxPurlinSpacing: 1800, maxGirtSpacing: 2000, minPitch: 3, maxPitch: 30, maxEaveHeight: 15000, maxSpan: 40000, requireDifferentReviewer: true },
    delivery: { requirePayment: true, requireApproval: true, expiryDays: 30, allowOverride: true },
    access: { 'u-sameer': 'reviewer' },
  }
}

export function summarize(model: Parameters<typeof generate>[0]): ProjectSummary {
  const g = generate(model)
  const s = model.structure
  const counts = issueCounts(g.issues)
  return { length: s?.length ?? 0, width: s?.width ?? 0, height: g.key?.ridge ?? 0, roof: s?.roof.type ?? 'none', bays: s?.bays ?? 0, parts: g.parts.filter((p) => !p.hidden).length, errors: counts.errors, warnings: counts.warnings }
}

/* ---------------------------------------------------------- Demo projects */
export function seedProjects(templates: DrawingTemplate[], prefix: string): DrawingProject[] {
  const t1 = templates.find((t) => t.id === 'tpl-industrial-shed')!
  const t2 = templates.find((t) => t.id === 'tpl-warehouse')!
  const make = (i: number, title: string, clientId: string, t: DrawingTemplate, status: DrawingProject['status'], daysAgo: number, due: number, description: string): DrawingProject => {
    const s = t.params
    const g = generate({ ...emptyLike(), structure: s, elements: t.elements })
    return {
      id: `dp-seed-${i}`,
      number: `${prefix}/26-27/${String(i).padStart(4, '0')}`,
      title,
      clientId,
      designerId: 'u-vikram',
      reviewerId: 'u-sameer',
      category: t.category,
      templateId: t.id,
      templateVersion: t.version,
      description,
      internalNotes: '',
      customerNotes: '',
      dueDate: dateKeyDaysFromToday(due),
      status,
      summary: { length: s.length, width: s.width, height: g.key?.ridge ?? 0, roof: s.roof.type, bays: s.bays, parts: g.parts.length, errors: 0, warnings: 0 },
      materialIds: [...new Set(Object.values(s.materials).filter(Boolean) as string[])],
      attachments: [],
      createdAt: isoDaysAgo(daysAgo, 11),
      createdBy: 'u-neha',
      updatedAt: isoDaysAgo(Math.max(0, daysAgo - 3), 16),
    }
  }
  return [
    make(1, 'Cold storage shed 30 × 15 m', 'c01', t1, 'in_progress', 9, 6, 'Portal frame shed for a cold storage unit. Client asked for a roller shutter on the front gable.'),
    make(2, 'Warehouse extension 60 × 30 m', 'c02', t2, 'draft', 2, 18, 'Warehouse extension next to the existing logistics park building.'),
  ]
}

function emptyLike() {
  return { schema: 1 as const, units: { display: 'mm' as const, decimals: 0 }, setup: { scale: 100, boundary: { enabled: false, min: [0, 0] as [number, number], max: [0, 0] as [number, number] }, workElevation: 0 }, structure: null, overrides: {}, elements: [] as Element[], groups: [], annotations: [], layers: [], views: { floorCut: 1200, sectionY: 0, detail: { parent: 'section' as const, center: [0, 0] as [number, number], size: [1, 1] as [number, number] }, autoDims: true }, sheets: [], meta: { createdAt: T0, updatedAt: T0 } }
}
