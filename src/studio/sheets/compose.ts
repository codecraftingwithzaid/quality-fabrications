import { formatDate, todayKey } from '@/lib/dates'
import { useBusiness } from '@/store/business-store'
import { useContent } from '@/store/content-store'
import type { DesignModel, Generated } from '../model/types'
import { findTemplate } from '../library'
import { useStudio } from '../store/studio-store'
import { templateSheetNote } from '../templates'
import type { DrawingProject, WatermarkMode } from '../types'
import type { SheetInput } from './layout'

function designNotes(model: DesignModel) {
  const t = findTemplate(model.meta.templateId)
  const note = templateSheetNote(model, t ? { ...t, version: model.meta.templateVersion ?? t.version } : undefined)
  return note ? [note] : []
}
/** Collects everything a sheet needs from the existing stores (company, client, team, revisions). */
export function composeSheetInput(opts: { project: DrawingProject; model: DesignModel; gen: Generated; watermark: WatermarkMode; revisionId?: string }): SheetInput {
  const studio = useStudio.getState()
  const biz = useBusiness.getState()
  const company = useContent.getState().company
  const name = (id?: string) => biz.team.find((m) => m.id === id)?.name ?? ''
  const revs = studio.revisions.filter((r) => r.projectId === opts.project.id).sort((a, b) => a.index - b.index)
  const rev = opts.revisionId ? revs.find((r) => r.id === opts.revisionId) : undefined
  const status = (s: string) => (s === 'approved' ? 'Approved' : s === 'submitted' ? 'For review' : s === 'changes_requested' ? 'Changes requested' : 'Superseded')
  const working = !rev
  const nextLabel = revs.length ? `${revs[revs.length - 1]!.label}+` : 'WIP'
  return {
    model: opts.model,
    gen: opts.gen,
    project: { number: opts.project.number, title: opts.project.title, customerNotes: opts.project.customerNotes },
    clientName: biz.clients.find((c) => c.id === opts.project.clientId)?.company ?? '—',
    company,
    settings: studio.settings,
    revision: { label: working ? nextLabel : rev.label, date: formatDate(working ? todayKey() : rev.createdAt), approved: rev?.status === 'approved', status: working ? 'Working copy' : status(rev.status) },
    revisions: revs.filter((r) => !rev || r.index <= rev.index).map((r) => ({ label: r.label, date: formatDate(r.createdAt), description: r.description, status: status(r.status) })),
    preparedBy: name(rev?.authorId ?? opts.project.designerId),
    reviewedBy: rev?.status === 'approved' ? name(rev.reviewerId) : '',
    watermark: opts.watermark,
    materials: new Map(studio.materials.map((m) => [m.id, m])),
    issuedOn: formatDate(todayKey()),
    designNotes: designNotes(opts.model),
  }
}
