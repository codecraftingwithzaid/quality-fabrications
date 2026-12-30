import { autoDims, partLookup, userDims } from '../model/dimensions'
import { annotationGraphic, arrowHead, dimGraphic, paperAt, type Graphic } from '../model/graphics'
import { projectView, viewGrids, VIEW_LABELS } from '../model/views'
import type { DesignModel, Generated, PartCategory, V2, ViewKey } from '../model/types'

/* --------------------------------------------------------------- Writer */
const LAYER_OF: Partial<Record<PartCategory, string>> = {
  column: 'S-PRIMARY', rafter: 'S-PRIMARY', truss: 'S-PRIMARY', beam: 'S-PRIMARY',
  purlin: 'S-SECONDARY', girt: 'S-SECONDARY', bracing: 'S-SECONDARY', 'eave-strut': 'S-SECONDARY',
  'roof-sheet': 'A-CLADDING', 'wall-panel': 'A-CLADDING', skylight: 'A-CLADDING', gutter: 'A-CLADDING', downpipe: 'A-CLADDING',
  door: 'A-OPENINGS', shutter: 'A-OPENINGS', window: 'A-OPENINGS', vent: 'A-OPENINGS', louver: 'A-OPENINGS',
  'base-plate': 'S-FOUNDATION', 'anchor-bolt': 'S-FOUNDATION', foundation: 'S-FOUNDATION',
}
const LAYERS: [string, number, string][] = [
  ['S-PRIMARY', 7, 'CONTINUOUS'], ['S-SECONDARY', 8, 'CONTINUOUS'], ['A-CLADDING', 9, 'CONTINUOUS'], ['A-OPENINGS', 5, 'CONTINUOUS'],
  ['S-FOUNDATION', 8, 'DASHED'], ['C-COMPONENTS', 3, 'CONTINUOUS'], ['C-CUSTOM', 30, 'CONTINUOUS'], ['G-GRID', 1, 'CENTER'], ['G-DIMENSIONS', 2, 'CONTINUOUS'], ['G-NOTES', 7, 'CONTINUOUS'], ['G-HIDDEN', 8, 'DASHED'],
]

/**
 * ASCII DXF (R12) of one 2D view in millimetres, generated from the same projected geometry
 * as the drawing sheets. Dimensions are exported as lines and text.
 */
export function viewToDxf(model: DesignModel, gen: Generated, view: ViewKey): string {
  const out: string[] = []
  const g = (code: number, value: string | number) => out.push(String(code), typeof value === 'number' ? (Math.round(value * 1e4) / 1e4).toString() : value)
  const fmt = (v: number) => v
  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSUNITS'); g(70, 4); g(9, '$MEASUREMENT'); g(70, 1); g(0, 'ENDSEC')
  g(0, 'SECTION'); g(2, 'TABLES')
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 3)
  for (const [name, desc, pattern] of [['CONTINUOUS', 'Solid line', [] as number[]], ['DASHED', '__ __ __', [6, -3]], ['CENTER', '____ _ ____', [20, -4, 4, -4]]] as const) {
    g(0, 'LTYPE'); g(2, name); g(70, 0); g(3, desc); g(72, 65); g(73, pattern.length); g(40, pattern.reduce((a, b) => a + Math.abs(b), 0))
    for (const p of pattern) g(49, p)
  }
  g(0, 'ENDTAB')
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, LAYERS.length)
  for (const [name, colour, lt] of LAYERS) {
    g(0, 'LAYER'); g(2, name); g(70, 0); g(62, colour); g(6, lt)
  }
  g(0, 'ENDTAB'); g(0, 'ENDSEC')
  g(0, 'SECTION'); g(2, 'ENTITIES')
  const lineE = (a: V2, b: V2, layer: string) => {
    g(0, 'LINE'); g(8, layer); g(10, fmt(a[0])); g(20, fmt(a[1])); g(30, 0); g(11, fmt(b[0])); g(21, fmt(b[1])); g(31, 0)
  }
  const polyE = (pts: V2[], layer: string, closed: boolean) => {
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) lineE(pts[i]!, pts[(i + 1) % pts.length]!, layer)
  }
  const textE = (at: V2, h: number, s: string, layer: string, angleDeg = 0, align: 'start' | 'middle' | 'end' = 'start') => {
    g(0, 'TEXT'); g(8, layer); g(10, at[0]); g(20, at[1]); g(30, 0); g(40, h); g(1, s.replace(/[^\x20-\x7e]/g, (c) => (c === '×' ? 'x' : c === '°' ? '%%d' : c === 'Ø' ? '%%c' : '?'))); if (angleDeg) g(50, angleDeg)
    if (align !== 'start') {
      g(72, align === 'middle' ? 1 : 2); g(11, at[0]); g(21, at[1]); g(31, 0)
    }
  }
  const hidden = new Set(model.layers.filter((l) => !l.visible).map((l) => l.id))
  const prims = projectView(gen, model, view, { hiddenLayers: hidden })
  for (const p of prims) {
    const layer = p.style === 'hidden' || p.style === 'overhead' ? 'G-HIDDEN' : (LAYER_OF[p.category] ?? (p.layerId === 'ly-custom' ? 'C-CUSTOM' : 'C-COMPONENTS'))
    if (p.circle) {
      g(0, 'CIRCLE'); g(8, layer); g(10, p.circle.c[0]); g(20, p.circle.c[1]); g(30, 0); g(40, p.circle.r)
    } else polyE(p.outline, layer, true)
    if (p.hole) polyE(p.hole, layer, true)
    for (const l of p.lines) polyE(l, layer, false)
  }
  const ext = Math.max(1500, model.setup.scale * 14)
  const paper = paperAt(model.setup.scale)
  for (const gl of viewGrids(gen, model, view, ext)) {
    lineE(gl.a, gl.b, 'G-GRID')
    g(0, 'CIRCLE'); g(8, 'G-GRID'); g(10, gl.bubble[0]); g(20, gl.bubble[1]); g(30, 0); g(40, paper.text * 1.3)
    textE(gl.bubble, paper.text, gl.label, 'G-GRID', 0, 'middle')
  }
  const graphic = (gr: Graphic, layer: string) => {
    for (const l of gr.lines) polyE(l, layer, false)
    for (const c of gr.circles ?? []) {
      g(0, 'CIRCLE'); g(8, layer); g(10, c.c[0]); g(20, c.c[1]); g(30, 0); g(40, c.r)
    }
    for (const a of gr.arrows) polyE(arrowHead(a.tip, a.dir, paper.arrow), layer, true)
    for (const t of gr.texts) textE(t.at, t.size, t.text, layer, (t.angle * 180) / Math.PI, t.anchor)
  }
  if (!hidden.has('ly-dimensions')) for (const d of [...autoDims(gen, model, view), ...userDims(model, gen, view, partLookup(gen))]) graphic(dimGraphic(d, paper, model.units.display), 'G-DIMENSIONS')
  for (const a of model.annotations) {
    if (a.view !== view || !a.visible) continue
    const gr = annotationGraphic(a, paper)
    if (gr) graphic(gr, 'G-NOTES')
  }
  textE([0, -paper.text * 6], paper.text * 1.4, `${VIEW_LABELS[view]} — units: mm — conceptual, not for construction`, 'G-NOTES')
  g(0, 'ENDSEC'); g(0, 'EOF')
  return out.join('\r\n') + '\r\n'
}

/* --------------------------------------------------------------- Reader */
export interface DxfData {
  lines: [V2, V2][]
  polylines: { pts: V2[]; closed: boolean }[]
  circles: { c: V2; r: number }[]
  arcs: { c: V2; r: number; start: number; end: number }[]
  texts: { at: V2; h: number; text: string }[]
  unitsToMm: number
  skipped: Record<string, number>
}

const UNIT_MM: Record<number, number> = { 0: 1, 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000 }

/** Reads LINE, LWPOLYLINE, POLYLINE, CIRCLE, ARC, TEXT and MTEXT from an ASCII DXF. */
export function parseDxf(source: string): DxfData {
  const rows = source.split(/\r?\n/)
  const pairs: [number, string][] = []
  for (let i = 0; i + 1 < rows.length; i += 2) {
    const code = Number.parseInt(rows[i]!.trim(), 10)
    if (Number.isNaN(code)) throw new Error('This does not look like an ASCII DXF file (binary DXF is not supported).')
    pairs.push([code, rows[i + 1]!.trim()])
  }
  const data: DxfData = { lines: [], polylines: [], circles: [], arcs: [], texts: [], unitsToMm: 1, skipped: {} }
  let i = 0
  let section = ''
  const num = (v: string | undefined) => Number(v ?? 0)
  while (i < pairs.length) {
    const [code, value] = pairs[i]!
    if (code === 0 && value === 'SECTION') {
      section = pairs[i + 1]?.[1] ?? ''
      i += 2
      continue
    }
    if (section === 'HEADER' && code === 9 && value === '$INSUNITS') {
      data.unitsToMm = UNIT_MM[num(pairs[i + 1]?.[1])] ?? 1
      i += 2
      continue
    }
    if (section !== 'ENTITIES' || code !== 0) {
      i++
      continue
    }
    const type = value
    const body: [number, string][] = []
    i++
    while (i < pairs.length && pairs[i]![0] !== 0) body.push(pairs[i++]!)
    const get = (c: number) => body.find((b) => b[0] === c)?.[1]
    if (type === 'LINE') data.lines.push([[num(get(10)), num(get(20))], [num(get(11)), num(get(21))]])
    else if (type === 'CIRCLE') data.circles.push({ c: [num(get(10)), num(get(20))], r: num(get(40)) })
    else if (type === 'ARC') data.arcs.push({ c: [num(get(10)), num(get(20))], r: num(get(40)), start: num(get(50)), end: num(get(51)) })
    else if (type === 'TEXT' || type === 'MTEXT') data.texts.push({ at: [num(get(10)), num(get(20))], h: num(get(40)) || 2.5, text: (get(1) ?? '').replace(/\\P/g, ' ').replace(/%%d/gi, '°').replace(/%%c/gi, 'Ø') })
    else if (type === 'LWPOLYLINE') {
      const pts: V2[] = []
      for (let k = 0; k < body.length; k++) if (body[k]![0] === 10) pts.push([num(body[k]![1]), num(body.slice(k).find((b) => b[0] === 20)?.[1])])
      data.polylines.push({ pts, closed: (num(get(70)) & 1) === 1 })
    } else if (type === 'POLYLINE') {
      const closed = (num(get(70)) & 1) === 1
      const pts: V2[] = []
      while (i < pairs.length && pairs[i]![1] !== 'SEQEND') {
        if (pairs[i]![0] === 0 && pairs[i]![1] === 'VERTEX') {
          i++
          const v: [number, string][] = []
          while (i < pairs.length && pairs[i]![0] !== 0) v.push(pairs[i++]!)
          pts.push([num(v.find((b) => b[0] === 10)?.[1]), num(v.find((b) => b[0] === 20)?.[1])])
        } else i++
      }
      data.polylines.push({ pts, closed })
    } else if (!['SEQEND', 'VERTEX', 'ENDSEC', 'EOF'].includes(type)) data.skipped[type] = (data.skipped[type] ?? 0) + 1
  }
  return data
}
