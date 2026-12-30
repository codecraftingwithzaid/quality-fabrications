import * as React from 'react'
import { useNavigate } from 'react-router'
import { History } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/surface'
import { MemberChip, PageHeader } from '@/admin/components/bits'
import { DataTable, type Column } from '@/admin/components/data-table'
import { downloadCsv, FilterSelect, SearchField, Toolbar } from '@/admin/components/filters'
import { useTeamLookup } from '@/admin/lib/session'
import { formatDate } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { Button } from '@/components/ui/button'
import { StudioGate, metres } from '../components/ui'
import { useStudio } from '../store/studio-store'
import type { Revision } from '../types'

const STATUS: Record<Revision['status'], { label: string; tone: 'warning' | 'success' | 'danger' | 'muted' }> = { submitted: { label: 'Awaiting review', tone: 'warning' }, approved: { label: 'Approved', tone: 'success' }, changes_requested: { label: 'Changes requested', tone: 'danger' }, superseded: { label: 'Superseded', tone: 'muted' } }

export default function RevisionHistoryPage() {
  useAdminTitle('Revision history')
  return (
    <StudioGate>
      <Revisions />
    </StudioGate>
  )
}

function Revisions() {
  const navigate = useNavigate()
  const revisions = useStudio((s) => s.revisions)
  const projects = useStudio((s) => s.projects)
  const members = useTeamLookup()
  const [status, setStatus] = React.useState('all')
  const [q, setQ] = React.useState('')
  const project = (id: string) => projects.find((p) => p.id === id)
  const rows = revisions.filter((r) => (status === 'all' || r.status === status) && (!q.trim() || `${project(r.projectId)?.number} ${project(r.projectId)?.title} ${r.description} ${r.label}`.toLowerCase().includes(q.trim().toLowerCase())))
  const columns: Column<Revision>[] = [
    { id: 'project', header: 'Project', sort: (r) => project(r.projectId)?.number ?? '', cell: (r) => <div className="min-w-0"><p className="truncate font-semibold">{project(r.projectId)?.title ?? 'Deleted project'}</p><p className="text-xs text-muted-foreground tabular-nums">{project(r.projectId)?.number}</p></div> },
    { id: 'rev', header: 'Rev', sort: (r) => r.index, cell: (r) => <span className="font-display text-base font-bold">{r.label}</span> },
    { id: 'desc', header: 'Description', hideBelow: 'md', cell: (r) => <span className="text-muted-foreground">{r.description}</span> },
    { id: 'status', header: 'Status', sort: (r) => r.status, cell: (r) => <div className="flex flex-wrap gap-1"><Badge size="sm" tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>{r.delivered && <Badge size="sm">Delivered</Badge>}</div> },
    { id: 'author', header: 'Author', hideBelow: 'lg', cell: (r) => <MemberChip member={members.get(r.authorId)} /> },
    { id: 'reviewer', header: 'Reviewer', hideBelow: 'xl', cell: (r) => (r.reviewerId ? <MemberChip member={members.get(r.reviewerId)} /> : <span className="text-subtle-foreground">—</span>) },
    { id: 'size', header: 'Size', hideBelow: 'xl', cell: (r) => <span className="text-muted-foreground tabular-nums">{metres(r.summary.length)} × {metres(r.summary.width)}</span> },
    { id: 'hash', header: 'Fingerprint', hideBelow: 'lg', cell: (r) => <span className="font-mono text-[11px] text-subtle-foreground">{r.hash.slice(0, 12)}</span> },
    { id: 'created', header: 'Submitted', align: 'right', sort: (r) => r.createdAt, cell: (r) => <span className="text-muted-foreground">{formatDate(r.createdAt)}</span> },
  ]
  return (
    <>
      <PageHeader title="Revision history" description="Every submitted revision across all drawing projects. Each one is an immutable snapshot identified by its SHA-256 fingerprint." actions={<Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv('drawing-revisions.csv', ['Project', 'Title', 'Revision', 'Description', 'Status', 'Author', 'Reviewer', 'Submitted', 'Reviewed', 'SHA-256'], rows.map((r) => [project(r.projectId)?.number ?? '', project(r.projectId)?.title ?? '', r.label, r.description, STATUS[r.status].label, members.get(r.authorId)?.name ?? '', members.get(r.reviewerId ?? '')?.name ?? '', r.createdAt, r.reviewedAt ?? '', r.hash]))}>Export CSV</Button>} />
      <Card>
        <Toolbar>
          <SearchField value={q} onChange={setQ} placeholder="Search project or description…" />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={Object.entries(STATUS).map(([value, m]) => ({ value, label: m.label }))} />
        </Toolbar>
        <DataTable rows={rows} columns={columns} rowKey={(r) => r.id} initialSort={{ id: 'created', dir: 'desc' }} onRowClick={(r) => navigate(`/admin/studio/projects/${r.projectId}?tab=revisions`)} caption="Revisions" mobileCard={(r) => <div><p className="font-semibold">Rev {r.label} · {project(r.projectId)?.title}</p><p className="text-xs text-muted-foreground">{STATUS[r.status].label} · {formatDate(r.createdAt)}</p></div>} empty={{ icon: <History />, title: 'No revisions yet', description: 'Revisions appear when designers submit their working copy for review.' }} />
      </Card>
    </>
  )
}
