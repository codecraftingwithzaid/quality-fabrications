import type { Layer, PartCategory } from './types'

/* ----------------------------------------------------------------- Layers */
export const LAYER = {
  structure: 'ly-structure',
  secondary: 'ly-secondary',
  cladding: 'ly-cladding',
  openings: 'ly-openings',
  foundations: 'ly-foundations',
  components: 'ly-components',
  custom: 'ly-custom',
  annotations: 'ly-annotations',
  dimensions: 'ly-dimensions',
} as const

export const DEFAULT_LAYERS: Layer[] = [
  { id: LAYER.structure, name: 'Primary structure', colour: '#4b5563', visible: true, locked: false, system: true },
  { id: LAYER.secondary, name: 'Secondary members', colour: '#6b7280', visible: true, locked: false, system: true },
  { id: LAYER.cladding, name: 'Cladding', colour: '#9ca3af', visible: true, locked: false, system: true },
  { id: LAYER.openings, name: 'Openings', colour: '#2563eb', visible: true, locked: false, system: true },
  { id: LAYER.foundations, name: 'Foundations', colour: '#78716c', visible: true, locked: false, system: true },
  { id: LAYER.components, name: 'Components', colour: '#0f766e', visible: true, locked: false, system: true },
  { id: LAYER.custom, name: 'Custom geometry', colour: '#b4541c', visible: true, locked: false, system: true },
  { id: LAYER.annotations, name: 'Annotations', colour: '#111827', visible: true, locked: false, system: true },
  { id: LAYER.dimensions, name: 'Dimensions', colour: '#111827', visible: true, locked: false, system: true },
]

export const CATEGORY_LAYER: Record<PartCategory, string> = {
  column: LAYER.structure, rafter: LAYER.structure, truss: LAYER.structure, beam: LAYER.structure,
  purlin: LAYER.secondary, girt: LAYER.secondary, bracing: LAYER.secondary, 'eave-strut': LAYER.secondary,
  'base-plate': LAYER.foundations, 'connection-plate': LAYER.structure, stiffener: LAYER.structure, 'anchor-bolt': LAYER.foundations, foundation: LAYER.foundations,
  'roof-sheet': LAYER.cladding, skylight: LAYER.cladding, gutter: LAYER.cladding, downpipe: LAYER.cladding, 'wall-panel': LAYER.cladding,
  door: LAYER.openings, shutter: LAYER.openings, window: LAYER.openings, vent: LAYER.openings, louver: LAYER.openings, partition: LAYER.components,
  stair: LAYER.components, platform: LAYER.components, handrail: LAYER.components, ladder: LAYER.components, walkway: LAYER.components, custom: LAYER.custom,
  plate: LAYER.components, shell: LAYER.components, infill: LAYER.components, accessory: LAYER.components,
}

export const CATEGORY_LABELS: Record<PartCategory, string> = {
  column: 'Columns', rafter: 'Rafters', truss: 'Trusses', beam: 'Beams', purlin: 'Purlins', girt: 'Girts', bracing: 'Bracing', 'eave-strut': 'Eave struts',
  'base-plate': 'Base plates', 'connection-plate': 'Connection plates', stiffener: 'Stiffeners', 'anchor-bolt': 'Anchor bolts', foundation: 'Foundations (conceptual)',
  'roof-sheet': 'Roof sheets', skylight: 'Skylights', gutter: 'Gutters', downpipe: 'Downpipes', 'wall-panel': 'Wall panels',
  door: 'Doors', shutter: 'Shutters', window: 'Windows', vent: 'Ventilation openings', louver: 'Louvers', partition: 'Partitions',
  stair: 'Staircases', platform: 'Platforms', handrail: 'Handrails', ladder: 'Ladders', walkway: 'Walkways', custom: 'Custom geometry',
  plate: 'Plates', shell: 'Shells', infill: 'Infill panels', accessory: 'Accessories',
}

/** Default material ids (seeded in the material library). */
export const MAT = {
  steel: 'mat-ms-primer',
  galv: 'mat-galv',
  roof: 'mat-roof-cc',
  wall: 'mat-wall-cc',
  skylight: 'mat-polycarbonate',
  concrete: 'mat-concrete',
  bolts: 'mat-galv',
  glass: 'mat-glass',
  alu: 'mat-aluminium',
  checker: 'mat-checker',
  ss: 'mat-ss',
  grating: 'mat-grating',
  mesh: 'mat-mesh',
  perforated: 'mat-perforated',
  solar: 'mat-solar-module',
  timber: 'mat-timber',
  rubber: 'mat-rubber',
  galvalume: 'mat-roof-galvalume',
  sandwich: 'mat-wall-sandwich',
} as const
