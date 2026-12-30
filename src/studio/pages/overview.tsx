import * as React from 'react'
import { Link } from 'react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { BadgeCheck, CalendarClock, ClipboardCheck, DraftingCompass, FileOutput, Hourglass, IndianRupee, LayoutTemplate, Plus, Timer, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, EmptyState } from '@/components/ui/surface'
import { BarList, CHART, ChartTooltip, axisProps } from '@/admin/components/charts'
import { DemoNote, DueText, KpiCard, Money, PageHeader, Timeline } from '@/admin/components/bits'
import { useClientLookup, useTeamLookup } from '@/admin/lib/session'
import { addDaysKey, diffDays, formatDate, relativeTime, todayKey } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { formatINRCompact, sum } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { ProjectStatusBadge, StudioGate } from '../components/ui'
import { useCommercialIndex, useEffectiveStatuses, useStudioAccess } from '../hooks'
import { useTemplateLibrary } from '../library'
import { useStudio } from '../store/studio-store'

export default function StudioOverviewPage() {
  useAdminTitle('Design Studio')
  return (
    <StudioGate>
      <Overview />
    </StudioGate>
  )
}

function Overview() {
  const access = useStudioAccess()
  const projects = useStudio((s) => s.projects)
  const revisions = useStudio((s) => s.revisions)
  const deliverables = useStudio((s) => s.deliverables)
  const activity = useStudio((s) => s.activity)
  const templates = useTemplateLibrary().all
  const payments = useBusiness((s) => s.payments)
  const statuses = useEffectiveStatuses()
  const index = useCommercialIndex()
  const members = useTeamLookup()
  const clients = useClientLookup()

  const m = React.useMemo(() => {
    const live = projects.filter((p) => p.status !== 'archived')
    const count = (st: string) => live.filter((p) => statuses.get(p.id) === st).length
    const approved = revisions.filter((r) => r.status === 'approved')
    const cs = projects.map((p) => ({ p, cs: index(p.id) }))
    const pendingRows = cs.filter((x) => x.cs.invoice && x.cs.invoice.status !== 'draft' && !x.cs.paid)
    const invoiceIds = new Set(cs.map((x) => x.cs.invoice?.invoice.id).filter(Boolean) as string[])
    const drawingPayments = payments.filter((pm) => invoiceIds.has(pm.invoiceId))
    const durations = projects
      .map((p) => {
        const first = approved.filter((r) => r.projectId === p.id && r.reviewedAt).sort((a, b) => a.reviewedAt!.localeCompare(b.reviewedAt!))[0]
        return first ? Math.max(0, diffDays(first.reviewedAt!, p.createdAt)) : null
      })
      .filter((n): n is number => n !== null)
    const usage = templates
      .map((t) => ({ label: t.name, value: projects.filter((p) => p.templateId === t.id).length }))
      .filter((u) => u.value > 0)
      .sort((a, b) => b.value - a.value)
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(`${todayKey().slice(0, 7)}-15T00:00:00Z`)
      d.setUTCMonth(d.getUTCMonth() - (5 - i))
      return d.toISOString().slice(0, 7)
    })
    const trend = months.map((key) => ({ label: formatDate(`${key}-15`, 'month'), collected: sum(drawingPayments.filter((pm) => pm.date.startsWith(key)), (pm) => pm.amount) }))
    const byClient = new Map<string, { clientId: string; projects: number; last: string; paid: number }>()
    for (const { p, cs: c } of cs) {
      const e = byClient.get(p.clientId) ?? { clientId: p.clientId, projects: 0, last: p.updatedAt, paid: 0 }
      e.projects += 1
      if (p.updatedAt > e.last) e.last = p.updatedAt
      e.paid += c.paidAmount
      byClient.set(p.clientId, e)
    }
    const horizon = addDaysKey(todayKey(), 14)
    return {
      total: live.length,
      archived: projects.length - live.length,
      drafts: count('draft'),
      inProgress: count('in_progress'),
      awaiting: count('awaiting_review'),
      approvedRevisions: approved.length,
      approvedProjects: new Set(approved.map((r) => r.projectId)).size,
      released: deliverables.filter((d) => d.state === 'released').length,
      generated: deliverables.length,
      paidProjects: cs.filter((x) => x.cs.paid).length,
      pending: sum(pendingRows, (x) => x.cs.balance),
      pendingCount: pendingRows.length,
      revenue: sum(drawingPayments, (pm) => pm.amount),
      paymentsCount: drawingPayments.length,
      avgDays: durations.length ? sum(durations, (d) => d) / durations.length : null,
      durations: durations.length,
      usage,
      trend,
      customers: [...byClient.values()].sort((a, b) => b.last.localeCompare(a.last)).slice(0, 6),
      awaitingList: live.filter((p) => statuses.get(p.id) === 'awaiting_review').slice(0, 6),
      deadlines: live.filter((p) => p.dueDate && p.dueDate <= horizon && !['delivered', 'archived'].includes(statuses.get(p.id) ?? '')).sort((a, b) => a.dueDate!.localeCompare(b.dueDate!)).slice(0, 6),
      recentRevisions: [...revisions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    }
  }, [projects, revisions, deliverables, templates, payments, statuses, index])

  const projectById = React.useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])
  const timeline = activity.slice(0, 10).map((a) => ({ id: a.id, type: 'project' as const, message: a.message, actorId: a.actorId, at: a.at, link: a.link }))

  return (
    <>
      <PageHeader
        title="Design Studio"
        description="Parametric shed and structure drawings, revisions, drawing packages and customer deliverables."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/admin/studio/projects">
                <DraftingCompass /> Drawing projects
              </Link>
            </Button>
            {access.can('project.create') && (
              <Button asChild>
                <Link to="/admin/studio/new">
                  <Plus /> New design
                </Link>
              </Button>
            )}
          </>
        }
      />
      <DemoNote className="mb-6">
        Studio data is stored in this browser (metadata in localStorage, models and files in IndexedDB). Role checks are enforced in the app, but there is no server, so they are not a security boundary. Designs are conceptual until an engineer reviews them.
      </DemoNote>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
        <KpiCard label="Drawing projects" value={m.total} hint="Projects that are not archived." sub={m.archived ? `${m.archived} archived` : undefined} icon={<DraftingCompass />} href="/admin/studio/projects" />
        <KpiCard label="Draft designs" value={m.drafts} hint="Created but not edited yet." sub={`${m.inProgress} in progress`} href="/admin/studio/projects?status=draft" />
        <KpiCard label="Awaiting review" value={m.awaiting} hint="Submitted revisions waiting for an engineer / reviewer." icon={<ClipboardCheck />} href="/admin/studio/approvals" accent={m.awaiting > 0} />
        <KpiCard label="Approved drawings" value={m.approvedRevisions} hint="Revisions approved by an internal reviewer. Internal approval is not a structural certification." sub={`${m.approvedProjects} project${m.approvedProjects === 1 ? '' : 's'}`} icon={<BadgeCheck />} />
        <KpiCard label="Customer deliverables" value={m.released} hint="Deliverables released to customers." sub={`${m.generated} generated`} icon={<FileOutput />} href="/admin/studio/deliverables" />
        <KpiCard label="Paid drawing projects" value={m.paidProjects} hint="Projects whose drawing invoice is fully paid (from Invoices and Payments)." icon={<Wallet />} />
        <KpiCard label="Pending drawing payments" value={<Money value={m.pending} compact />} hint="Outstanding balance on issued drawing invoices." sub={`${m.pendingCount} invoice${m.pendingCount === 1 ? '' : 's'}`} icon={<Hourglass />} />
        <KpiCard label="Total drawing revenue" value={<Money value={m.revenue} compact />} hint="Payments recorded against drawing invoices. Nothing is estimated." sub={`${m.paymentsCount} payment${m.paymentsCount === 1 ? '' : 's'}`} icon={<IndianRupee />} />
        <KpiCard label="Avg. design time" value={m.avgDays === null ? '—' : `${m.avgDays.toFixed(1)} d`} hint="Average days from project creation to the first approved revision." sub={m.durations ? `${m.durations} approved project${m.durations === 1 ? '' : 's'}` : 'No approvals yet'} icon={<Timer />} />
        <KpiCard label="Most-used template" value={<span className="text-[17px] sm:text-[19px]">{m.usage[0]?.label ?? '—'}</span>} hint="Template used by the most drawing projects." sub={m.usage[0] ? `${m.usage[0].value} project${m.usage[0].value === 1 ? '' : 's'}` : 'No projects yet'} icon={<LayoutTemplate />} href="/admin/studio/templates" />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader title="Drawing revenue" description="Payments against drawing invoices, last 6 months" />
          <CardContent>
            {m.revenue === 0 ? (
              <EmptyState className="py-10" icon={<IndianRupee />} title="No drawing payments yet" description="Revenue appears when payments are recorded against invoices raised from drawing orders." />
            ) : (
              <div className="h-60" role="img" aria-label={`Drawing revenue ${formatINRCompact(m.revenue)} over the last 6 months`}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={m.trend} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                    <CartesianGrid stroke={CHART.grid} vertical={false} />
                    <XAxis dataKey="label" {...axisProps} />
                    <YAxis {...axisProps} tickFormatter={(v) => formatINRCompact(v)} width={64} />
                    <RTooltip content={<ChartTooltip money />} cursor={{ fill: 'var(--hover)' }} />
                    <Bar dataKey="collected" name="Collected" fill={CHART.c1} radius={[3, 3, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
        <Card className="xl:col-span-4">
          <CardHeader title="Template usage" description="Projects created from each template" />
          <CardContent>{m.usage.length ? <BarList items={m.usage.slice(0, 6)} /> : <p className="py-6 text-center text-[13px] text-muted-foreground">No projects use a template yet.</p>}</CardContent>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader title="Awaiting approval" action={<Button variant="subtle" size="xs" asChild><Link to="/admin/studio/approvals">Open approvals</Link></Button>} />
          <CardContent>
            {m.awaitingList.length ? (
              <ul className="grid divide-y divide-border">
                {m.awaitingList.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <Link to={`/admin/studio/projects/${p.id}?tab=revisions`} className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold hover:underline">{p.title}</span>
                      <span className="block text-xs text-muted-foreground tabular-nums">{p.number}</span>
                    </Link>
                    <span className="text-xs text-muted-foreground">{relativeTime(p.updatedAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-[13px] text-muted-foreground">Nothing waiting for review.</p>
            )}
          </CardContent>
        </Card>
        <Card className="xl:col-span-4">
          <CardHeader title="Upcoming deadlines" description="Due in the next 14 days or overdue" />
          <CardContent>
            {m.deadlines.length ? (
              <ul className="grid divide-y divide-border">
                {m.deadlines.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <Link to={`/admin/studio/projects/${p.id}`} className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold hover:underline">{p.title}</span>
                      <span className="mt-0.5 block"><ProjectStatusBadge status={statuses.get(p.id) ?? p.status} size="sm" /></span>
                    </Link>
                    <span className="flex items-center gap-1.5 text-[13px]">
                      <CalendarClock className="size-3.5 text-muted-foreground" aria-hidden />
                      <DueText date={p.dueDate} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-[13px] text-muted-foreground">No deadlines in the next two weeks.</p>
            )}
          </CardContent>
        </Card>
        <Card className="xl:col-span-4">
          <CardHeader title="Recent revisions" action={<Button variant="subtle" size="xs" asChild><Link to="/admin/studio/revisions">All revisions</Link></Button>} />
          <CardContent>
            {m.recentRevisions.length ? (
              <ul className="grid divide-y divide-border">
                {m.recentRevisions.map((r) => {
                  const p = projectById.get(r.projectId)
                  return (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                      <Link to={`/admin/studio/projects/${r.projectId}?tab=revisions`} className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold hover:underline">
                          Rev {r.label} · {p?.title ?? 'Deleted project'}
                        </span>
                        <span className="block text-xs text-muted-foreground">{r.status === 'submitted' ? 'Submitted' : r.status === 'approved' ? 'Approved' : r.status === 'changes_requested' ? 'Changes requested' : 'Superseded'} · {relativeTime(r.createdAt)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="py-6 text-center text-[13px] text-muted-foreground">No revisions submitted yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-6">
          <CardHeader title="Recent drawing activity" />
          <CardContent>
            <Timeline items={timeline} members={members} empty="Studio activity appears here as projects are created, edited, reviewed and delivered." />
          </CardContent>
        </Card>
        <Card className="xl:col-span-6">
          <CardHeader title="Customer drawing activity" />
          <CardContent>
            {m.customers.length ? (
              <ul className="grid divide-y divide-border">
                {m.customers.map((c) => (
                  <li key={c.clientId} className="flex items-center justify-between gap-3 py-2.5">
                    <Link to={`/admin/clients/${c.clientId}`} className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold hover:underline">{clients.get(c.clientId)?.company ?? 'Unknown client'}</span>
                      <span className="block text-xs text-muted-foreground">
                        {c.projects} drawing project{c.projects === 1 ? '' : 's'} · active {relativeTime(c.last)}
                      </span>
                    </Link>
                    <span className="text-[13px] font-semibold tabular-nums">{c.paid ? <Money value={c.paid} compact /> : <span className="text-muted-foreground">No payments</span>}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-[13px] text-muted-foreground">No customers have drawing projects yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
