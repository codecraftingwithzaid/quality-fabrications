import type { ParamField } from './types'

type Extra = { help?: string; when?: { key: string; is: (string | number | boolean)[] }; step?: number }
export const len = (key: string, label: string, group: string, min: number, max: number, x: Extra = {}): ParamField => ({ key, label, group, type: 'length', min, max, ...x })
export const cnt = (key: string, label: string, group: string, min: number, max: number, x: Extra = {}): ParamField => ({ key, label, group, type: 'count', min, max, ...x })
export const ang = (key: string, label: string, group: string, min: number, max: number, x: Extra = {}): ParamField => ({ key, label, group, type: 'angle', min, max, ...x })
export const num = (key: string, label: string, group: string, min: number, max: number, x: Extra = {}): ParamField => ({ key, label, group, type: 'number', min, max, ...x })
export const ch = (key: string, label: string, group: string, options: [string, string][], x: Extra = {}): ParamField => ({ key, label, group, type: 'choice', options: options.map(([value, l]) => ({ value, label: l })), ...x })
export const bool = (key: string, label: string, group: string, x: Extra = {}): ParamField => ({ key, label, group, type: 'boolean', ...x })
export const prof = (key: string, label: string, group: string, x: Extra = {}): ParamField => ({ key, label, group, type: 'profile', ...x })
export const mat = (key: string, label: string, group: string, x: Extra = {}): ParamField => ({ key, label, group, type: 'material', ...x })

/** Standard sentence shared by every family's notes. */
export const INDICATIVE = 'Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked.'
export const NOT_CODE = 'Dimensions are not checked against any building, fire, access or safety code.'
