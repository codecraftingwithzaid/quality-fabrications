import * as React from 'react'
import { Link } from 'react-router'
import { BadgeCheck, ClipboardCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, EmptyState } from '@/components/ui/surface'
import { DemoNote, MemberChip, PageHeader } from '@/admin/components/bits'
import { useClientLookup, useCurrentUser, useTeamLookup } from '@/admin/lib/session'
import { formatDate, relativeTime } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { StudioGate, metres } from '../components/ui'
import { useStudioAccess } from '../hooks'
import { generate } from '../model/generate'
import type { DesignModel } from '../model/types'
import { validateModel } from '../model/validate'
import { useStudio } from '../store/studio-store'
import type { Revision } from '../types'
import { ReviewDialog } from './project-detail'

export default function ApprovalsPage() {
  useAdminTitle('Approvals')
  return (
    <StudioGate>
      <Approvals />
    </StudioGate>
  )
}

function Approvals() {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const revisions = useStudio((s) => s.revisions)
  const reviews = useStudio((s) => s.reviews)
  const projects = useStudio((s) => s.projects)
  const materials = useStudio((s) => s.materials)
  const rules = useStudio((s) => s.settings.rules)
  const fourEyes = useStudio((s) => s.settings.rules.requireDifferentReviewer)
  const members = useTeamLookup()
  const clients = useClientLookup()
  const [open, setOpen] = React.useState<Revision | null>(null)
  const queue = revisions.filter((r) => r.status === 'submitted').sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const decided = [...reviews].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20)
  const issuesOf = (m: DesignModel) => validateModel(m, generate(m), { materials: new Map(materials.map((x) => [x.id, x.status])), rules })
  const openProject = open ? projects.find((p) => p.id === open.projectId) : undefined
  return (
    <>
      <PageHeader title="Approvals" description="Revisions submitted for review. Reviewers approve a revision or ask for changes; the decision is logged with the validation result." />
      <DemoNote className="mb-5">Approval here is an internal drawing review. It does not certify structural design, loads or safety{fourEyes ? '. Authors cannot approve their own revisions.' : '.'}</DemoNote>
      <Card className="mb-5">
        <CardHeader title={`Waiting for review (${queue.length})`} />
        <CardContent>
          {queue.length ? (
            <ul className="grid gap-3">
              {queue.map((r) => {
                const p = projects.find((x) => x.id === r.projectId)
                const own = r.authorId === user.id && fourEyes
                return (
                  <li key={r.id} className="flex flex-wrap items-center gap-4 rounded-lg border border-border p-4">
                    <span className="grid size-11 place-items-center rounded-md bg-warning-soft font-display text-lg font-bold text-warning">{r.label}</span>
                    <div className="min-w-0 flex-1">
                      <Link to={`/admin/studio/projects/${r.projectId}?tab=revisions`} className="font-semibold hover:underline">{p?.title ?? 'Project'}</Link>
                      <p className="text-[12.5px] text-muted-foreground"><span className="tabular-nums">{p?.number}</span> · {clients.get(p?.clientId ?? '')?.company} · {metres(r.summary.length)} × {metres(r.summary.width)} · {r.description}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-[12px] text-muted-foreground"><MemberChip member={members.get(r.authorId)} /> submitted {relativeTime(r.createdAt)}{p?.reviewerId && <> · assigned to {members.get(p.reviewerId)?.name}</>}</p>
                    </div>
                    {access.can('review.decide') ? (
                      <Button onClick={() => setOpen(r)} disabled={own} title={own ? 'Another reviewer must decide on your own revision' : undefined}><BadgeCheck /> {own ? 'Your revision' : 'Review'}</Button>
                    ) : (
                      <Badge size="sm" tone="muted">Reviewer role required</Badge>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState className="py-10" icon={<ClipboardCheck />} title="Nothing to review" description="Submitted revisions appear here in the order they arrived." />
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader title="Recent decisions" />
        <CardContent>
          {decided.length ? (
            <ul className="grid divide-y divide-border">
              {decided.map((d) => {
                const r = revisions.find((x) => x.id === d.revisionId)
                const p = projects.find((x) => x.id === d.projectId)
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-3 py-3 text-[13px]">
                    <Badge size="sm" tone={d.decision === 'approved' ? 'success' : 'danger'}>{d.decision === 'approved' ? 'Approved' : 'Changes requested'}</Badge>
                    <Link to={`/admin/studio/projects/${d.projectId}?tab=revisions`} className="font-semibold hover:underline">Rev {r?.label} · {p?.title}</Link>
                    <span className="text-muted-foreground">{members.get(d.reviewerId)?.name} · {formatDate(d.at, 'datetime')} · {d.validation.errors} errors, {d.validation.warnings} warnings</span>
                    {d.comment && <span className="w-full text-muted-foreground">“{d.comment}”</span>}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="py-4 text-[13px] text-muted-foreground">No decisions yet.</p>
          )}
        </CardContent>
      </Card>
      {open && openProject && <ReviewDialog revision={open} project={openProject} onClose={() => setOpen(null)} issuesOf={issuesOf} />}
    </>
  )
}
