import { uid } from '@/lib/utils'
import { generate } from '../model/generate'
import { geometryHash } from '../model/geometry-hash'
import { modelHash } from '../model/serialize'
import { VIEW_KEYS } from '../model/types'
import { fileDb, modelDb } from '../store/model-db'
import { useStudio } from '../store/studio-store'
import type { Deliverable, DeliverableFile, DrawingProject, FileKind, Revision, WatermarkMode } from '../types'
import { composeSheetInput } from './compose'
import { toPdf, toPng } from './display'
import { viewToDxf } from './dxf'
import { buildSheets } from './layout'
import { zip } from './zip'

export interface DeliverableOptions {
  pdf: boolean
  dxf: boolean
  png: boolean
  model: boolean
  bundle: boolean
}

const fileBase = (p: DrawingProject) => p.number.replace(/[\\/:*?"<>|]+/g, '-')

/** Loads a revision snapshot and checks it against the hash recorded when it was submitted. */
export async function loadRevisionModel(rev: Revision) {
  const snap = await modelDb.get(rev.snapshotKey)
  if (!snap) throw new Error(`The snapshot of revision ${rev.label} is not in this browser's storage.`)
  const hash = await modelHash(snap.model)
  if (hash !== rev.hash) throw new Error(`Revision ${rev.label} failed its integrity check (stored hash does not match). It will not be used.`)
  return snap.model
}

export const GEOMETRY_CHANGED = 'The geometry generated from this revision today differs from the geometry that was reviewed (a Studio generator has changed since). Submit a new revision for review, or a Studio administrator can override with a reason.'
/** Regenerates a revision and compares the geometry with the fingerprint recorded at submission. */
export async function checkRevisionGeometry(rev: Revision): Promise<'same' | 'changed' | 'unchecked'> {
  if (!rev.geometryHash) return 'unchecked'
  const model = await loadRevisionModel(rev)
  return (await geometryHash(generate(model))) === rev.geometryHash ? 'same' : 'changed'
}

/**
 * Generates deliverable files from an immutable revision snapshot. The watermark is part of the
 * drawing content, so every PDF, PNG and DXF carries it. Model files are only produced unwatermarked.
 */
export async function generateDeliverable(args: { project: DrawingProject; revision: Revision; options: DeliverableOptions; watermark: WatermarkMode; actorId: string; override?: string; onProgress?: (m: string) => void }): Promise<Deliverable> {
  const { project, revision, options, watermark, actorId } = args
  const say = args.onProgress ?? (() => {})
  say('Checking the revision snapshot…')
  const model = await loadRevisionModel(revision)
  const gen = generate(model)
  const geometry = revision.geometryHash ? ((await geometryHash(gen)) === revision.geometryHash ? 'same' : 'changed') : 'unchecked'
  if (geometry === 'changed' && watermark !== 'preview' && !args.override?.trim()) throw new Error(GEOMETRY_CHANGED)
  const input = composeSheetInput({ project, model, gen, watermark, revisionId: revision.id })
  const id = uid('dlv')
  const files: DeliverableFile[] = []
  const created = new Date().toISOString()
  const base = `${fileBase(project)}-rev-${revision.label}`
  const bundle: { name: string; data: Blob | string }[] = []
  const put = async (name: string, blob: Blob, kind: FileKind) => {
    const key = `dlv:${id}:${files.length + 1}`
    await fileDb.put(key, { blob, name, mime: blob.type, size: blob.size, createdAt: created })
    files.push({ key, name, size: blob.size, mime: blob.type, kind })
    bundle.push({ name, data: blob })
  }
  try {
    const drawings = buildSheets(input)
    if (options.pdf) {
      say('Writing the vector PDF…')
      await put(`${base}-drawings.pdf`, await toPdf(drawings, { title: `${project.number} ${project.title} — Rev ${revision.label}`, author: input.company.name, subject: watermark === 'preview' ? 'Concept preview — not for construction' : 'Drawing set' }), 'pdf')
    }
    if (options.dxf) {
      say('Writing DXF views…')
      const views = [...new Set(model.sheets.flatMap((s) => s.viewports.map((v) => v.view)).filter((v): v is (typeof VIEW_KEYS)[number] => !!v))]
      const dxfs = views.map((v) => ({ name: `${base}-${v}.dxf`, data: watermark === 'preview' ? viewToDxf(model, gen, v).replace('ENTITIES\r\n', `ENTITIES\r\n0\r\nTEXT\r\n8\r\nWATERMARK\r\n10\r\n0\r\n20\r\n${-model.setup.scale * 40}\r\n30\r\n0\r\n40\r\n${model.setup.scale * 6}\r\n1\r\n${input.settings.watermark.lines.join(' / ').replace(/[^\x20-\x7e]/g, '-')}\r\n`) : viewToDxf(model, gen, v) }))
      const z = await zip(dxfs)
      await put(`${base}-dxf.zip`, z, 'zip')
      bundle.pop()
      dxfs.forEach((d) => bundle.push(d))
    }
    if (options.png) {
      const pngs: { name: string; data: Blob }[] = []
      for (let i = 0; i < drawings.length; i++) {
        say(`Rendering sheet ${i + 1} of ${drawings.length} as PNG…`)
        pngs.push({ name: `${base}-${model.sheets[i]!.number}.png`, data: await toPng(drawings[i]!, 150) })
        await new Promise((r) => setTimeout(r, 0))
      }
      await put(`${base}-sheets-png.zip`, await zip(pngs), 'zip')
      bundle.pop()
      pngs.forEach((p) => bundle.push(p))
    }
    if (options.model && watermark !== 'preview') {
      say('Building 3D model files…')
      const { exportModel } = await import('../editor/three-export')
      const materials = useStudio.getState().materials
      const { exportDesign } = await import('../model/serialize')
      const json = new Blob([exportDesign(model, { title: project.title, number: project.number, revision: revision.label })], { type: 'application/json' })
      const stl = await exportModel('stl', gen, materials)
      const glb = await exportModel('glb', gen, materials)
      await put(`${base}-model.zip`, await zip([{ name: `${base}.qfdesign.json`, data: json }, { name: `${base}.stl`, data: stl }, { name: `${base}.glb`, data: glb }]), 'zip')
    }
    if (options.bundle && bundle.length > 1) {
      say('Packing the customer package…')
      const readme = [
        `${input.company.name} — drawing package`,
        `Project: ${project.title} (${project.number})`,
        `Customer: ${input.clientName}`,
        `Revision: ${revision.label} (${revision.status === 'approved' ? 'internally approved' : revision.status})`,
        `Generated: ${created}`,
        watermark === 'preview' ? 'Status: CONCEPT PREVIEW — NOT FOR CONSTRUCTION (watermarked).' : 'Status: released drawing set.',
        '',
        'These drawings show a conceptual design. Member sizes are indicative and have not been structurally designed.',
        'Structural, connection and foundation design must be done and certified by a qualified structural engineer before fabrication or construction.',
      ].join('\r\n')
      await put(`${base}-customer-package.zip`, await zip([...bundle.filter((b) => !b.name.endsWith('-customer-package.zip')), { name: 'README.txt', data: readme }]), 'zip')
    }
    if (!files.length) throw new Error('Choose at least one file type')
    const d: Deliverable = { id, projectId: project.id, revisionId: revision.id, revisionLabel: revision.label, title: `Rev ${revision.label} ${watermark === 'preview' ? 'concept preview' : 'drawing set'}`, files, watermark, createdAt: created, createdBy: actorId, state: 'generated', allowDownload: true, downloads: [], notes: [], geometry }
    useStudio.getState().addDeliverable(d, actorId, args.override)
    return d
  } catch (e) {
    await Promise.all(files.map((f) => fileDb.delete(f.key).catch(() => undefined)))
    throw e
  }
}
