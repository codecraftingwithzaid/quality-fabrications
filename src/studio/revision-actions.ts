import { useBusiness } from '@/store/business-store'
import { AccessError, can, studioRoleOf } from './access'
import { generate } from './model/generate'
import { geometryHash } from './model/geometry-hash'
import { modelHash } from './model/serialize'
import type { DesignModel } from './model/types'
import { modelDb, revisionKey } from './store/model-db'
import { summarize } from './model/summary'
import { useStudio } from './store/studio-store'
import type { DrawingProject, Revision } from './types'

/**
 * Freezes the current model as the next revision: an immutable IndexedDB snapshot plus a SHA-256
 * hash, then records the revision as submitted for review.
 */
export async function submitRevision(args: { project: DrawingProject; model: DesignModel; description: string; notes: string; actorId: string; errors: number }): Promise<Revision> {
  const st = useStudio.getState()
  const member = useBusiness.getState().team.find((m) => m.id === args.actorId)
  if (!can(studioRoleOf(member, st.settings.access), 'review.submit')) throw new AccessError('review.submit')
  if (args.errors > 0) throw new Error(`Fix the ${args.errors} validation error${args.errors === 1 ? '' : 's'} before submitting for review`)
  if (!args.description.trim()) throw new Error('Describe what this revision contains')
  if (['awaiting_review', 'archived'].includes(args.project.status)) throw new Error(args.project.status === 'archived' ? 'Archived projects cannot be submitted' : 'A revision is already waiting for review')
  const index = st.revisions.filter((r) => r.projectId === args.project.id).reduce((m, r) => Math.max(m, r.index + 1), 0)
  const key = revisionKey(args.project.id, index)
  const snapshot = structuredClone(args.model)
  const hash = await modelHash(snapshot)
  const geometry = await geometryHash(generate(snapshot))
  const createdAt = new Date().toISOString()
  await modelDb.putSnapshot(key, { model: snapshot, savedAt: createdAt, savedBy: args.actorId })
  return useStudio.getState().addRevision({ projectId: args.project.id, index, description: args.description.trim(), notes: args.notes.trim(), authorId: args.actorId, createdAt, snapshotKey: key, hash, geometryHash: geometry, summary: summarize(snapshot) }, args.actorId)
}
