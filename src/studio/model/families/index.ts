/** Registry of parametric families. Adding a structure type means adding one module to this list. */
import { LADDER, PLATFORM, RAILING, SPIRAL_STAIR, STAIR } from './access'
import { CANOPY } from './canopy'
import { SHELL } from './equipment'
import { BRACKET, ENCLOSURE, PANEL, TABLE_FRAME } from './fabrication'
import { LATTICE_TOWER, SOLAR_MOUNT, TRUSS_BRIDGE } from './infrastructure'
import { CANTILEVER_RACK, RACK } from './storage'
import { DOME, FRAME, SPACE_FRAME, TRUSS } from './structural'
import type { FamilyDef } from './types'

export const FAMILY_LIST: FamilyDef[] = [STAIR, SPIRAL_STAIR, LADDER, RAILING, PLATFORM, TABLE_FRAME, ENCLOSURE, BRACKET, PANEL, RACK, CANTILEVER_RACK, TRUSS, FRAME, SHELL, CANOPY, LATTICE_TOWER, TRUSS_BRIDGE, SOLAR_MOUNT, SPACE_FRAME, DOME]
export const FAMILIES: Record<string, FamilyDef> = Object.fromEntries(FAMILY_LIST.map((f) => [f.id, f]))
export const getFamily = (id: string): FamilyDef | undefined => FAMILIES[id]
export type { FamilyDef } from './types'
