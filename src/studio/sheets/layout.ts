import type { CompanyProfile } from '@/data/types'
import { autoDims, partLookup, userDims } from '../model/dimensions'
import { CATEGORY_LABELS } from '../model/generate'
import { annotationGraphic, arrowHead, dimGraphic, paperAt, type Graphic } from '../model/graphics'
import { componentSchedule } from '../model/schedule'
import { formatLength, scaleLabel, STANDARD_SCALES } from '../model/units'
import { projectAll, projectView, projectionOf, viewGrids, VIEW_LABELS, type Prim } from '../model/views'
import type { DesignModel, Generated, PartCategory, SheetDef, SheetLayout, SheetSize, SheetViewport, V2 } from '../model/types'
import type { StudioMaterial, StudioSettings, WatermarkMode } from '../types'
import { circle, fitText, line, measureText, poly, rect, text, wrapText, type DItem, type Drawing } from './display'

export const SHEET_MM: Record<SheetSize, [number, number]> = { A4: [297, 210], A3: [420, 297], A2: [594, 420] }
export const sheetDims = (s: Pick<SheetDef, 'size' | 'orientation'>): [number, number] => {
  const [w, h] = SHEET_MM[s.size]
  return s.orientation === 'portrait' ? [h, w] : [w, h]
}

export interface SheetInput {
  model: DesignModel
  gen: Generated
  project: { number: string; title: string; customerNotes: string }
  clientName: string
  company: CompanyProfile
  settings: StudioSettings
  revision: { label: string; date: string; approved: boolean; status: string }
  revisions: { label: string; date: string; description: string; status: string }[]
  preparedBy: string
  reviewedBy: string
  watermark: WatermarkMode
  materials: Map<string, StudioMaterial>
  issuedOn: string
  /** Notes generated from the design: the template it started from and its limitations. */
  designNotes?: string[]
}

const INK = '#17181a'
const GREY = '#6b7078'
const LIGHT = '#9aa0a6'
const COPPER = '#9e4815'
const W_CUT = 0.5
const W_MAIN = 0.35
const W_THIN = 0.18

/* ------------------------------------------------------------ Builders */
export function buildSheets(input: SheetInput): Drawing[] {
  return input.model.sheets.map((s, i) => buildSheet(s, i, input))
}

export function buildSheet(sheet: SheetDef, index: number, input: SheetInput): Drawing {
  const [W, H] = sheetDims(sheet)
  const small = sheet.size === 'A4'
  const ml = small ? 15 : 20
  const m = small ? 7 : 10
  const items: DItem[] = []
  const fx = ml
  const fy = m
  const fw = W - ml - m
  const fh = H - 2 * m
  items.push(rect(5, 5, W - 10, H - 10, { stroke: INK, width: 0.25 }))
  items.push(rect(fx, fy, fw, fh, { stroke: INK, width: 0.7 }))
  // Zone ticks along the frame
  const zones = Math.round(fw / 50)
  for (let i = 1; i < zones; i++) {
    const x = fx + (fw * i) / zones
    items.push(line([[x, 5], [x, fy]], { stroke: INK, width: 0.18 }), line([[x, H - 5], [x, H - m]], { stroke: INK, width: 0.18 }))
  }
  const tbW = small ? 160 : 186
  const tbH = small ? 40 : 48
  const tbX = fx + fw - tbW
  const tbY = fy + fh - tbH
  items.push(...titleBlock(tbX, tbY, tbW, tbH, sheet, index, input))
  const revW = Math.min(small ? 100 : 150, fw - tbW - 4)
  if (revW > 60) items.push(...revisionTable(tbX - revW, tbY, revW, tbH, input))
  const area = { x: fx + 4, y: fy + 4, w: fw - 8, h: fh - tbH - 8 }
  const cells = layoutCells(sheet.layout, area)
  sheet.viewports.forEach((vp, i) => {
    const cell = cells[i]
    if (cell) items.push(...viewportItems(vp, cell, input))
  })
  items.push(...watermarkItems(W, H, input, fx, fy, fh))
  return { w: W, h: H, items, title: `${input.project.number} ${sheet.number} ${sheet.title}` }
}

type Cell = { x: number; y: number; w: number; h: number }
function layoutCells(layout: SheetLayout, a: Cell): Cell[] {
  const g = 6
  const half = (a.w - g) / 2
  const halfH = (a.h - g) / 2
  switch (layout) {
    case '1':
      return [a]
    case '2h':
      return [{ ...a, w: half }, { ...a, x: a.x + half + g, w: half }]
    case '2v':
      return [{ ...a, h: halfH }, { ...a, y: a.y + halfH + g, h: halfH }]
    case '3': {
      const lw = (a.w - g) * 0.6
      const rw = a.w - g - lw
      return [{ ...a, w: lw }, { x: a.x + lw + g, y: a.y, w: rw, h: halfH }, { x: a.x + lw + g, y: a.y + halfH + g, w: rw, h: halfH }]
    }
    case '4':
      return [{ x: a.x, y: a.y, w: half, h: halfH }, { x: a.x + half + g, y: a.y, w: half, h: halfH }, { x: a.x, y: a.y + halfH + g, w: half, h: halfH }, { x: a.x + half + g, y: a.y + halfH + g, w: half, h: halfH }]
  }
}

/* ---------------------------------------------------------- Viewports */
function label(cell: Cell, title: string, sub: string): DItem[] {
  const y = cell.y + cell.h - 3
  const w = measureText(title, 3.2, true)
  return [text(cell.x + 2, y, 3.2, title, { bold: true }), line([[cell.x + 2, y + 1], [cell.x + 2 + w, y + 1]], { stroke: INK, width: 0.35 }), text(cell.x + 4 + w, y, 2.3, sub, { fill: GREY })]
}

function viewportItems(vp: SheetViewport, cell: Cell, input: SheetInput): DItem[] {
  const content: Cell = { x: cell.x + 2, y: cell.y + 2, w: cell.w - 4, h: cell.h - 12 }
  const out: DItem[] = []
  if (vp.kind === 'view' && vp.view) {
    const view = vp.view
    const r = viewDrawing(input.model, input.gen, view, content, vp.scale, input.model.units.display)
    out.push(r.group, ...label(cell, (vp.title || VIEW_LABELS[view]).toUpperCase(), r.fits ? `SCALE ${scaleLabel(r.scale)}` : `SCALE ${scaleLabel(r.scale)} — DOES NOT FIT, REDUCE SCALE`))
  } else if (vp.kind === 'illustration') {
    out.push(isoDrawing(input, content), ...label(cell, (vp.title || 'Isometric view').toUpperCase(), 'NOT TO SCALE · VECTOR ILLUSTRATION'))
  } else if (vp.kind === 'schedule') out.push(...scheduleTable(input, content), ...label(cell, (vp.title || 'Component schedule').toUpperCase(), 'APPROXIMATE WEIGHTS FROM NOMINAL GEOMETRY'))
  else if (vp.kind === 'notes') out.push(...notesBlock(input, content), ...label(cell, (vp.title || 'General notes').toUpperCase(), ''))
  else if (vp.kind === 'index') out.push(...indexTable(input, content), ...label(cell, (vp.title || 'Drawing index').toUpperCase(), `${input.model.sheets.length} SHEETS`))
  return out
}

const STRUCTURAL = new Set<PartCategory>(['column', 'rafter', 'truss', 'beam'])
const SHEETY = new Set<PartCategory>(['roof-sheet', 'wall-panel', 'skylight'])

/** A 2D view placed in a cell at a standard scale. Returns the group, chosen scale and fit flag. */
export function viewDrawing(model: DesignModel, gen: Generated, view: SheetViewport['view'] & string, cell: Cell, requested: number, units: DesignModel['units']['display']) {
  const hidden = new Set(model.layers.filter((l) => !l.visible).map((l) => l.id))
  const prims = projectView(gen, model, view, { hiddenLayers: hidden })
  const ext = Math.max(1500, model.setup.scale * 14)
  const grids = viewGrids(gen, model, view, ext)
  const dims = hidden.has('ly-dimensions') ? [] : [...autoDims(gen, model, view), ...userDims(model, gen, view, partLookup(gen))]
  const notes = hidden.has('ly-annotations') ? [] : model.annotations.filter((a) => a.view === view && a.visible)
  let box: [number, number, number, number]
  if (view === 'detail') {
    const d = model.views.detail
    box = [d.center[0] - d.size[0] / 2, d.center[1] - d.size[1] / 2, d.center[0] + d.size[0] / 2, d.center[1] + d.size[1] / 2]
  } else {
    box = [Infinity, Infinity, -Infinity, -Infinity]
    const grow = (p: V2) => {
      box = [Math.min(box[0], p[0]), Math.min(box[1], p[1]), Math.max(box[2], p[0]), Math.max(box[3], p[1])]
    }
    prims.forEach((p) => {
      grow([p.bbox[0], p.bbox[1]])
      grow([p.bbox[2], p.bbox[3]])
    })
    grids.forEach((g) => [g.a, g.b, g.bubble].forEach(grow))
    const paper0 = paperAt(model.setup.scale)
    dims.forEach((d) => dimGraphic(d, paper0, units).lines.flat().forEach(grow))
    if (!Number.isFinite(box[0])) box = [0, 0, 10000, 10000]
  }
  const bw = Math.max(1, box[2] - box[0]) * 1.08
  const bh = Math.max(1, box[3] - box[1]) * 1.08
  const need = Math.max(bw / cell.w, bh / cell.h)
  const scale = requested > 0 ? requested : (STANDARD_SCALES.find((s) => s >= need) ?? Math.ceil(need))
  const fits = scale >= need - 1e-9
  const mu = (box[0] + box[2]) / 2
  const mv = (box[1] + box[3]) / 2
  const cx = cell.x + cell.w / 2
  const cy = cell.y + cell.h / 2
  const P = (p: V2): [number, number] => [cx + (p[0] - mu) / scale, cy - (p[1] - mv) / scale]
  const items: DItem[] = []
  const paper = paperAt(scale)
  for (const g of grids) {
    items.push(line([P(g.a), P(g.b)], { stroke: COPPER, width: 0.13, dash: [8, 1.5, 1.5, 1.5] }))
    const r = (paper.text * 1.3) / scale
    const [bx, by] = P(g.bubble)
    items.push(circle(bx, by, r, { stroke: COPPER, width: 0.25, fill: '#ffffff' }), text(bx, by, r * 1.05, g.label, { anchor: 'middle', baseline: 'middle', bold: true, fill: COPPER }))
  }
  for (const p of prims) items.push(...primItems(p, P, scale))
  if (view !== 'detail' && projectionOf(view, model) === model.views.detail.parent) {
    const d = model.views.detail
    const a = P([d.center[0] - d.size[0] / 2, d.center[1] + d.size[1] / 2])
    const b = P([d.center[0] + d.size[0] / 2, d.center[1] - d.size[1] / 2])
    items.push(rect(a[0], a[1], b[0] - a[0], b[1] - a[1], { stroke: COPPER, width: 0.25, dash: [3, 1.5] }), text(a[0] + 1, a[1] - 1, 2.5, 'D1', { bold: true, fill: COPPER }))
  }
  for (const d of dims) items.push(...graphicItems(dimGraphic(d, paper, units), P, scale, paper.arrow))
  for (const a of notes) {
    if (a.type === 'dim-linear' || a.type === 'dim-angular' || a.type === 'dim-radial') continue
    const g = annotationGraphic(a, paper)
    if (g) items.push(...graphicItems(g, P, scale, paper.arrow))
  }
  return { group: { t: 'group', clip: [cell.x, cell.y, cell.w, cell.h], items } as DItem, scale, fits }
}

function primItems(p: Prim, P: (v: V2) => [number, number], scale: number): DItem[] {
  const dashed = p.style === 'overhead' || p.style === 'hidden'
  const cut = p.style === 'cut'
  const sheet = SHEETY.has(p.category)
  const width = cut ? W_CUT : STRUCTURAL.has(p.category) ? W_MAIN : sheet ? 0.13 : 0.25
  const out: DItem[] = []
  if (p.circle && !dashed) {
    const [x, y] = P(p.circle.c)
    out.push(circle(x, y, p.circle.r / scale, { stroke: INK, width, fill: cut ? GREY : '#ffffff' }))
  } else
    out.push(
      poly(p.outline.map(P), {
        stroke: dashed ? GREY : INK,
        width: dashed ? W_THIN : width,
        fill: dashed ? undefined : cut ? GREY : '#ffffff',
        dash: p.style === 'overhead' ? [4, 1.5] : p.style === 'hidden' ? [1.5, 1] : undefined,
      }),
    )
  if (p.hole) out.push(poly(p.hole.map(P), { stroke: INK, width: 0.18, fill: '#ffffff' }))
  for (const l of p.lines) out.push(line(l.map(P), { stroke: INK, width: 0.13 }))
  return out
}

function graphicItems(g: Graphic, P: (v: V2) => [number, number], scale: number, arrow: number): DItem[] {
  const out: DItem[] = []
  for (const l of g.lines) out.push(line(l.map(P), { stroke: INK, width: W_THIN }))
  for (const c of g.circles ?? []) {
    const [x, y] = P(c.c)
    out.push(circle(x, y, c.r / scale, { stroke: INK, width: 0.25, fill: '#ffffff' }))
  }
  for (const a of g.arrows) out.push(poly(arrowHead(a.tip, a.dir, arrow).map(P), { fill: INK }))
  for (const t of g.texts) {
    const [x, y] = P(t.at)
    out.push(text(x, y, t.size / scale, t.text, { anchor: t.anchor, baseline: t.baseline === 'middle' ? 'middle' : 'bottom', angle: (t.angle * 180) / Math.PI }))
  }
  return out
}

const FILL: Partial<Record<PartCategory, string>> = { foundation: '#a8a6a1', 'roof-sheet': '#9e3a2e', 'wall-panel': '#d9dee3', skylight: '#dfeef5', window: '#a9c8d8' }
function isoDrawing(input: SheetInput, cell: Cell): DItem {
  const hidden = new Set(input.model.layers.filter((l) => !l.visible).map((l) => l.id))
  const prims = projectAll(input.gen, 'iso', { hiddenLayers: hidden })
  let box = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of prims) box = [Math.min(box[0]!, p.bbox[0]), Math.min(box[1]!, p.bbox[1]), Math.max(box[2]!, p.bbox[2]), Math.max(box[3]!, p.bbox[3])]
  if (!Number.isFinite(box[0]!)) return { t: 'group', items: [text(cell.x + cell.w / 2, cell.y + cell.h / 2, 3, 'No geometry', { anchor: 'middle', fill: GREY })] }
  const s = Math.max((box[2]! - box[0]!) / (cell.w * 0.94), (box[3]! - box[1]!) / (cell.h * 0.94))
  const mu = (box[0]! + box[2]!) / 2
  const mv = (box[1]! + box[3]!) / 2
  const P = (p: V2): [number, number] => [cell.x + cell.w / 2 + (p[0] - mu) / s, cell.y + cell.h / 2 - (p[1] - mv) / s]
  const items = prims.map((p) => {
    const colour = input.materials.get(p.materialId)?.visual.colour ?? FILL[p.category] ?? '#8a8f96'
    return poly(p.outline.map(P), { fill: colour, stroke: '#2a2d31', width: 0.08, fillOpacity: p.category === 'skylight' || p.category === 'window' ? 0.6 : undefined })
  })
  return { t: 'group', clip: [cell.x, cell.y, cell.w, cell.h], items }
}

function table(cell: Cell, cols: { label: string; w: number; align?: 'end' }[], rows: string[][], footer?: string): DItem[] {
  const out: DItem[] = []
  const rh = 4.4
  const total = cols.reduce((t, c) => t + c.w, 0)
  const k = Math.min(1, cell.w / total)
  const ws = cols.map((c) => c.w * k)
  const maxRows = Math.max(0, Math.floor((cell.h - rh - (footer ? rh : 0)) / rh))
  const shown = rows.slice(0, rows.length > maxRows ? Math.max(0, maxRows - 1) : maxRows)
  const hidden = rows.length - shown.length
  let y = cell.y
  out.push(rect(cell.x, y, ws.reduce((a, b) => a + b, 0), rh, { fill: '#eceae6', stroke: INK, width: 0.18 }))
  let x = cell.x
  cols.forEach((c, i) => {
    out.push(text(c.align === 'end' ? x + ws[i]! - 1.2 : x + 1.2, y + rh / 2, 2.2, fitText(c.label.toUpperCase(), 2.2, ws[i]! - 2.4, true), { baseline: 'middle', bold: true, anchor: c.align === 'end' ? 'end' : 'start' }))
    x += ws[i]!
  })
  y += rh
  for (const r of [...shown, ...(hidden > 0 ? [[`+${hidden} more rows — see the CSV schedule`]] : [])]) {
    x = cell.x
    out.push(line([[cell.x, y + rh], [cell.x + ws.reduce((a, b) => a + b, 0), y + rh]], { stroke: LIGHT, width: 0.1 }))
    r.forEach((v, i) => {
      const w = i === 0 && r.length === 1 ? ws.reduce((a, b) => a + b, 0) : ws[i]!
      const c = cols[i]!
      out.push(text(c.align === 'end' ? x + w - 1.2 : x + 1.2, y + rh / 2, 2.2, fitText(v, 2.2, w - 2.4), { baseline: 'middle', anchor: c.align === 'end' && r.length > 1 ? 'end' : 'start', fill: r.length === 1 ? GREY : INK }))
      x += w
    })
    y += rh
  }
  out.push(rect(cell.x, cell.y, ws.reduce((a, b) => a + b, 0), y - cell.y, { stroke: INK, width: 0.18 }))
  if (footer) out.push(text(cell.x, y + 3.6, 2, footer, { fill: GREY }))
  return out
}

function scheduleTable(input: SheetInput, cell: Cell): DItem[] {
  const mats = new Map([...input.materials].map(([id, m]) => [id, { name: m.name, density: m.engineering.density, thickness: m.engineering.thickness }]))
  const { rows, totals } = componentSchedule(input.gen, mats)
  const units = input.model.units.display
  return table(
    cell,
    [{ label: 'Mark', w: 14 }, { label: 'Item', w: 34 }, { label: 'Section / size', w: 40 }, { label: 'Qty', w: 12, align: 'end' }, { label: 'Length each', w: 22, align: 'end' }, { label: 'Material', w: 46 }, { label: 'Approx. kg', w: 20, align: 'end' }],
    rows.map((r) => [r.mark, CATEGORY_LABELS[r.category], r.description, String(r.qty), r.length ? formatLength(r.length, units) : r.area ? `${r.area.toFixed(1)} m²` : '—', r.materialName, r.weight === undefined ? '—' : Math.round(r.weight).toLocaleString('en-IN')]),
    `Total ${totals.parts} parts · approx. ${Math.round(totals.weight).toLocaleString('en-IN')} kg${totals.weightComplete ? '' : ' (some materials have no density)'} · not a fabrication take-off`,
  )
}

function notesBlock(input: SheetInput, cell: Cell): DItem[] {
  const notes = [...input.settings.titleBlock.notes, ...(input.designNotes ?? []), ...(input.project.customerNotes ? input.project.customerNotes.split('\n').filter(Boolean) : [])]
  const out: DItem[] = []
  let y = cell.y + 3
  const size = 2.5
  notes.forEach((nt, i) => {
    const lines = wrapText(nt, size, cell.w - 8)
    lines.forEach((l, j) => {
      if (y > cell.y + cell.h - 2) return
      if (j === 0) out.push(text(cell.x, y, size, `${i + 1}.`, { bold: true }))
      out.push(text(cell.x + 6, y, size, l))
      y += size * 1.45
    })
    y += 1
  })
  return out
}

function indexTable(input: SheetInput, cell: Cell): DItem[] {
  return table(
    cell,
    [{ label: 'Sheet', w: 16 }, { label: 'Title', w: 70 }, { label: 'Size', w: 14 }, { label: 'Rev', w: 12 }],
    input.model.sheets.map((s) => [s.number, s.title, s.size, input.revision.label]),
  )
}

/* -------------------------------------------------------- Title block */
export function logoItems(x: number, y: number, size: number): DItem[] {
  const k = size / 64
  const P = (px: number, py: number): [number, number] => [x + px * k, y + py * k]
  const sw = 6 * k
  return [
    poly([P(16, 0), P(64, 0), P(64, 64), P(0, 64), P(0, 16)], { fill: '#B4541C' }),
    poly([P(13, 20), P(29, 20), P(29, 44), P(13, 44)], { stroke: '#ffffff', width: sw, cap: 'square' }),
    line([P(24, 39), P(31, 46)], { stroke: '#ffffff', width: sw, cap: 'square' }),
    line([P(39, 44), P(39, 20), P(52, 20)], { stroke: '#ffffff', width: sw, cap: 'square' }),
    line([P(39, 32), P(48, 32)], { stroke: '#ffffff', width: sw, cap: 'square' }),
  ]
}

function titleBlock(x: number, y: number, w: number, h: number, sheet: SheetDef, index: number, input: SheetInput): DItem[] {
  const out: DItem[] = [rect(x, y, w, h, { stroke: INK, width: 0.7, fill: '#ffffff' })]
  const c = input.company
  const tb = input.settings.titleBlock
  const r1 = h * 0.34
  const L = (lx: number, ly: number, v: string) => text(lx, ly, 1.7, v.toUpperCase(), { fill: GREY, bold: true })
  const V = (lx: number, ly: number, v: string, maxW: number, size = 2.6, bold = false) => text(lx, ly, size, fitText(v, size, maxW, bold), { bold })
  // Row 1: company
  let tx = x + 2.5
  if (tb.showLogo) {
    if (tb.logo) out.push({ t: 'image', x: x + 2.5, y: y + 2, w: r1 - 4, h: r1 - 4, href: tb.logo, px: tb.logoPx })
    else out.push(...logoItems(x + 2.5, y + 2, r1 - 4))
    tx = x + r1 + 1
  }
  const half = w * 0.55
  out.push(V(tx, y + 5.4, c.name.toUpperCase(), half - (tx - x) - 2, 3.2, true))
  out.push(V(tx, y + 9, [c.address.line1, c.address.city, c.address.state].filter(Boolean).join(', '), half - (tx - x) - 2, 1.9))
  out.push(V(tx, y + 12, [c.phone, c.email, c.gstin ? `GSTIN ${c.gstin}` : ''].filter(Boolean).join(' · '), half - (tx - x) - 2, 1.9))
  out.push(line([[x + half, y], [x + half, y + r1]], { stroke: INK, width: 0.25 }))
  out.push(L(x + half + 2, y + 3.4, 'Project'))
  wrapText(input.project.title, 2.8, w - half - 4, true).slice(0, 2).forEach((t, i) => out.push(text(x + half + 2, y + 7.4 + i * 3.6, 2.8, t, { bold: true })))
  out.push(line([[x, y + r1], [x + w, y + r1]], { stroke: INK, width: 0.35 }))
  // Row 2: customer + drawing title
  const r2 = y + r1
  const rh = (h - r1) / 3
  out.push(L(x + 2, r2 + 3, 'Customer'), V(x + 2, r2 + rh - 1.4, input.clientName, half - 4))
  out.push(line([[x + half, r2], [x + half, r2 + rh]], { stroke: INK, width: 0.18 }))
  out.push(L(x + half + 2, r2 + 3, 'Drawing title'), V(x + half + 2, r2 + rh - 1.4, sheet.title, w - half - 4, 2.6, true))
  out.push(line([[x, r2 + rh], [x + w, r2 + rh]], { stroke: INK, width: 0.18 }))
  // Row 3: number / rev / scale / units / sheet
  const r3 = r2 + rh
  const cols3 = [{ k: 'Drawing no.', v: `${input.project.number} / ${sheet.number}`, w: 0.42 }, { k: 'Rev', v: input.revision.label, w: 0.1 }, { k: 'Scale', v: sheetScale(sheet), w: 0.16 }, { k: 'Units', v: input.model.units.display === 'ft-in' ? 'ft-in' : input.model.units.display, w: 0.12 }, { k: 'Sheet', v: `${index + 1} of ${input.model.sheets.length}`, w: 0.2 }]
  let cx = x
  cols3.forEach((col, i) => {
    const cw = w * col.w
    out.push(L(cx + 2, r3 + 3, col.k), V(cx + 2, r3 + rh - 1.4, col.v, cw - 3, 2.5, i === 0))
    cx += cw
    if (i < cols3.length - 1) out.push(line([[cx, r3], [cx, r3 + rh]], { stroke: INK, width: 0.18 }))
  })
  out.push(line([[x, r3 + rh], [x + w, r3 + rh]], { stroke: INK, width: 0.18 }))
  // Row 4: people, date, status
  const r4 = r3 + rh
  const cols4 = [{ k: 'Prepared', v: input.preparedBy, w: 0.22 }, { k: 'Reviewed', v: input.reviewedBy || '—', w: 0.22 }, { k: 'Date', v: input.issuedOn, w: 0.18 }, { k: 'Status', v: input.revision.approved ? 'INTERNALLY APPROVED · NOT CERTIFIED' : 'CONCEPTUAL — NOT FOR CONSTRUCTION', w: 0.38 }]
  cx = x
  cols4.forEach((col, i) => {
    const cw = w * col.w
    out.push(L(cx + 2, r4 + 3, col.k), V(cx + 2, r4 + rh - 1.4, col.v, cw - 3, i === 3 ? 2.1 : 2.4, i === 3))
    if (i === 3 && !input.revision.approved) out[out.length - 1] = { ...(out[out.length - 1] as Extract<DItem, { t: 'text' }>), fill: '#b42318' }
    cx += cw
    if (i < cols4.length - 1) out.push(line([[cx, r4], [cx, r4 + rh]], { stroke: INK, width: 0.18 }))
  })
  return out
}

function sheetScale(sheet: SheetDef) {
  const views = sheet.viewports.filter((v) => v.kind === 'view')
  if (!views.length) return 'NTS'
  const scales = new Set(views.map((v) => (v.scale > 0 ? v.scale : 0)))
  if (scales.size === 1 && !scales.has(0)) return scaleLabel([...scales][0]!)
  return 'As shown'
}

function revisionTable(x: number, y: number, w: number, h: number, input: SheetInput): DItem[] {
  const out: DItem[] = [rect(x, y, w, h, { stroke: INK, width: 0.35, fill: '#ffffff' })]
  const rh = h / 5
  const cols = [0.12, 0.22, 0.46, 0.2]
  const heads = ['Rev', 'Date', 'Description', 'Status']
  let cx = x
  heads.forEach((hd, i) => {
    out.push(text(cx + 1.5, y + rh / 2, 1.8, hd.toUpperCase(), { baseline: 'middle', bold: true, fill: GREY }))
    cx += w * cols[i]!
  })
  out.push(line([[x, y + rh], [x + w, y + rh]], { stroke: INK, width: 0.25 }))
  input.revisions.slice(-4).forEach((r, ri) => {
    const ry = y + rh * (ri + 1)
    cx = x
    ;[r.label, r.date, r.description || '—', r.status].forEach((v, i) => {
      out.push(text(cx + 1.5, ry + rh / 2, 2.1, fitText(v, 2.1, w * cols[i]! - 3), { baseline: 'middle' }))
      cx += w * cols[i]!
    })
    out.push(line([[x, ry + rh], [x + w, ry + rh]], { stroke: LIGHT, width: 0.1 }))
  })
  if (!input.revisions.length) out.push(text(x + 1.5, y + rh * 1.5, 2.1, 'Working copy — not yet issued for review', { baseline: 'middle', fill: GREY }))
  return out
}

/* ----------------------------------------------------------- Watermark */
export function watermarkItems(W: number, H: number, input: SheetInput, fx: number, fy: number, fh: number): DItem[] {
  const wm = input.settings.watermark
  if (input.watermark === 'clean') return []
  if (input.watermark === 'company') return [text(fx, fy + fh + 3.6, 2, `Issued by ${input.company.name} on ${input.issuedOn}. Conceptual design; see general notes.`, { fill: GREY })]
  const lines = wm.lines.filter(Boolean)
  const size = Math.max(3, wm.size)
  const items: DItem[] = []
  const block = (cx: number, cy: number, k = 1) => {
    const a = wm.angle
    const rad = (a * Math.PI) / 180
    lines.forEach((l, i) => {
      const off = (i - (lines.length - 1) / 2) * size * k * 1.35
      items.push(text(cx + Math.sin(rad) * off * -1, cy + Math.cos(rad) * off, size * k * (i === 0 ? 1.15 : 1), l, { anchor: 'middle', baseline: 'middle', bold: i === 0, angle: -a, fill: '#17181a', opacity: wm.opacity }))
    })
    if (wm.showLogo) {
      const s = size * k * 2.2
      const lx = cx - s / 2
      const ly = cy - (lines.length / 2) * size * k * 1.35 - s - size * k * 0.6
      items.push({ t: 'group', items: logoItems(lx, ly, s).map((it) => (it.t === 'path' ? { ...it, opacity: wm.opacity } : it)) })
    }
  }
  if (wm.mode === 'single') block(W / 2, H / 2, 2.2)
  else {
    const dx = size * 26
    const dy = size * 14
    for (let row = 0, y = dy * 0.6; y < H; y += dy, row++) for (let x = (row % 2 ? dx / 2 : 0) + dx * 0.35; x < W; x += dx) block(x, y)
  }
  return [{ t: 'group', items }]
}
