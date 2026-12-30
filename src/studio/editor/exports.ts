import { toast } from 'sonner'
import { componentSchedule, scheduleCsv } from '../model/schedule'
import { exportDesign } from '../model/serialize'
import type { DesignModel, Generated, ViewKey } from '../model/types'
import { VIEW_LABELS } from '../model/views'
import { scaleLabel } from '../model/units'
import { text, toPng, toSvg, type Drawing } from '../sheets/display'
import { viewToDxf } from '../sheets/dxf'
import { viewDrawing, watermarkItems, type SheetInput } from '../sheets/layout'
import { downloadBlob } from '../store/model-db'
import { useStudio } from '../store/studio-store'
import type { DrawingProject, WatermarkMode } from '../types'

export const fileBase = (p: Pick<DrawingProject, 'number' | 'title'>) => `${p.number.replace(/[\\/:*?"<>|]+/g, '-')}`

export function exportNative(model: DesignModel, project: DrawingProject) {
  downloadBlob(new Blob([exportDesign(model, { title: project.title, number: project.number })], { type: 'application/json' }), `${fileBase(project)}.qfdesign.json`)
}

/** One 2D view on an A3 page at the largest standard scale that fits. */
export function singleViewDrawing(model: DesignModel, gen: Generated, view: ViewKey, project: DrawingProject, input: Pick<SheetInput, 'settings' | 'company' | 'watermark' | 'issuedOn'>): Drawing {
  const W = 420
  const H = 297
  const cell = { x: 15, y: 15, w: W - 30, h: H - 40 }
  const r = viewDrawing(model, gen, view, cell, 0, model.units.display)
  const items = [r.group, text(15, H - 12, 4, `${VIEW_LABELS[view].toUpperCase()} · SCALE ${scaleLabel(r.scale)} (A3)`, { bold: true }), text(15, H - 6, 2.6, `${project.number} — ${project.title} · units ${model.units.display} · conceptual, not for construction`, { fill: '#6b7078' })]
  items.push(...watermarkItems(W, H, input as SheetInput, 15, 15, H - 30))
  return { w: W, h: H, items, title: `${project.number} ${VIEW_LABELS[view]}` }
}

export function exportViewSvg(d: Drawing, name: string) {
  downloadBlob(new Blob([toSvg(d)], { type: 'image/svg+xml' }), `${name}.svg`)
}

export async function exportViewPng(d: Drawing, name: string, dpi = 200) {
  const id = toast.loading('Rendering PNG…')
  try {
    downloadBlob(await toPng(d, dpi), `${name}.png`)
    toast.success('PNG ready', { id, description: `${dpi} dpi raster of the vector drawing` })
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'PNG export failed', { id })
  }
}

export function exportDxf(model: DesignModel, gen: Generated, view: ViewKey, project: DrawingProject, watermark: WatermarkMode) {
  let dxf = viewToDxf(model, gen, view)
  if (watermark === 'preview') {
    const lines = useStudio.getState().settings.watermark.lines.join(' / ')
    dxf = dxf.replace('0\r\nENDSEC\r\n0\r\nEOF', `0\r\nTEXT\r\n8\r\nWATERMARK\r\n10\r\n0\r\n20\r\n${-model.setup.scale * 30}\r\n30\r\n0\r\n40\r\n${model.setup.scale * 6}\r\n1\r\n${lines.replace(/[^\x20-\x7e]/g, '-')}\r\n0\r\nENDSEC\r\n0\r\nEOF`)
  }
  downloadBlob(new Blob([dxf], { type: 'application/dxf' }), `${fileBase(project)}-${view}.dxf`)
}

export function exportScheduleCsv(gen: Generated, project: DrawingProject) {
  const mats = new Map(useStudio.getState().materials.map((m) => [m.id, { name: m.name, density: m.engineering.density, thickness: m.engineering.thickness }]))
  downloadBlob(new Blob([scheduleCsv(componentSchedule(gen, mats).rows)], { type: 'text/csv' }), `${fileBase(project)}-schedule.csv`)
}

export async function export3d(kind: 'stl' | 'glb', gen: Generated, project: DrawingProject) {
  const id = toast.loading(`Building ${kind.toUpperCase()}…`)
  try {
    const mod = await import('./three-export')
    const blob = await mod.exportModel(kind, gen, useStudio.getState().materials)
    downloadBlob(blob, `${fileBase(project)}.${kind}`)
    toast.success(`${kind.toUpperCase()} ready`, { id, description: kind === 'stl' ? 'Mesh in millimetres. STL has no colours or materials.' : 'Binary glTF with material colours, in metres.' })
  } catch (e) {
    toast.error(e instanceof Error ? e.message : '3D export failed', { id })
  }
}
