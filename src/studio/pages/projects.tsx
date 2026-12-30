import * as React from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Archive, ArchiveRestore, Download, DraftingCompass, PencilRuler, Plus, UserRoundCog, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/controls'
import { ConfirmDialog } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/menu'
import { Card } from '@/components/ui/surface'
import { DueText, MemberChip, PageHeader } from '@/admin/components/bits'
import { DataTable, type Column } from '@/admin/components/data-table'
import { downloadCsv, FilterSelect, SearchField, StatusTabs, Toolbar } from '@/admin/components/filters'
import { useClientLookup, useCurrentUser, useTeamLookup } from '@/admin/lib/session'
import { formatDate, relativeTime } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { useBusiness } from '@/store/business-store'
import { STATUS_META } from '../commerce'
import { ProjectStatusBadge, StudioGate, TEMPLATE_CATEGORY_META, metres } from '../components/ui'
import { useEffectiveStatuses, useRun, useStudioAccess } from '../hooks'
import { useTemplateLibrary } from '../library'
import { useStudio } from '../store/studio-store'
import { LIFECYCLE, TEMPLATE_CATEGORIES, type DrawingProject, type EffectiveStatus } from '../types'

type Tab = 'active' | 'review' | 'commercial' | 'delivered' | 'archived' | 'all'
const TAB_STATUSES: Record<Tab, EffectiveStatus[] | null> = {
  active: ['draft', 'in_progress', 'changes_requested'],
  review: ['awaiting_review'],
  commercial: ['approved', 'quoted', 'awaiting_payment', 'paid'],
  delivered: ['delivered'],
  archived: ['archived'],
  all: null,
}

export default function DrawingProjectsPage() {
  useAdminTitle('Drawing projects')
  return (
    <StudioGate>
      <ProjectsList />
    </StudioGate>
  )
}

function ProjectsList() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const projects = useStudio((s) => s.projects)
  const templates = useTemplateLibrary().all
  const archive = useStudio((s) => s.archiveProjects)
  const restore = useStudio((s) => s.restoreProject)
  const update = useStudio((s) => s.updateProject)
  const team = useBusiness((s) => s.team)
  const statuses = useEffectiveStatuses()
  const members = useTeamLookup()
  const clients = useClientLookup()
  const [q, setQ] = React.useState('')
  const [tab, setTab] = React.useState<Tab>(() => (params.get('status') === 'archived' ? 'archived' : 'all'))
  const [status, setStatus] = React.useState(() => params.get('status') ?? 'all')
  const [category, setCategory] = React.useState('all')
  const [designer, setDesigner] = React.useState('all')
  const [selected, setSelected] = React.useState<string[]>([])
  const [confirmArchive, setConfirmArchive] = React.useState(false)
  const tplName = React.useMemo(() => new Map(templates.map((t) => [t.id, t.name])), [templates])

  const statusOf = (p: DrawingProject) => statuses.get(p.id) ?? p.status
  const byTab = (t: Tab) => projects.filter((p) => !TAB_STATUSES[t] || TAB_STATUSES[t]!.includes(statusOf(p)))
  const rows = React.useMemo(() => {
    const needle = q.trim().toLowerCase()
    return byTab(tab).filter((p) => {
      if (status !== 'all' && statusOf(p) !== status) return false
      if (category !== 'all' && p.category !== category) return false
      if (designer !== 'all' && p.designerId !== designer) return false
      if (!needle) return true
      return [p.number, p.title, clients.get(p.clientId)?.company, p.description, tplName.get(p.templateId ?? '')].some((v) => v?.toLowerCase().includes(needle))
    })
  }, [projects, tab, status, category, designer, q, statuses, clients, tplName]) // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => setSelected((s) => s.filter((id) => rows.some((r) => r.id === id))), [rows])
  const allSelected = rows.length > 0 && rows.every((r) => selected.includes(r.id))
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const designers = team.filter((m) => m.status === 'active')

  const columns: Column<DrawingProject>[] = [
    {
      id: 'sel',
      header: <Checkbox checked={allSelected} onCheckedChange={(c) => setSelected(c ? rows.map((r) => r.id) : [])} aria-label="Select all projects on this list" />,
      cell: (p) => <Checkbox checked={selected.includes(p.id)} onCheckedChange={() => toggle(p.id)} aria-label={`Select ${p.number}`} />,
      className: 'w-10',
    },
    {
      id: 'project',
      header: 'Project',
      sort: (p) => p.number,
      cell: (p) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">{p.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            <span className="tabular-nums">{p.number}</span> · {clients.get(p.clientId)?.company ?? 'Unknown client'}
          </p>
        </div>
      ),
    },
    { id: 'status', header: 'Status', sort: (p) => LIFECYCLE.indexOf(statusOf(p)), cell: (p) => <ProjectStatusBadge status={statusOf(p)} /> },
    {
      id: 'size',
      header: 'Size',
      hideBelow: 'lg',
      sort: (p) => p.summary.length * p.summary.width,
      cell: (p) => <span className="whitespace-nowrap tabular-nums text-muted-foreground">{p.summary.length ? `${metres(p.summary.length)} × ${metres(p.summary.width)}` : 'Custom'}</span>,
    },
    { id: 'template', header: 'Template', hideBelow: 'xl', cell: (p) => <span className="text-muted-foreground">{tplName.get(p.templateId ?? '') ?? TEMPLATE_CATEGORY_META[p.category].label}</span> },
    { id: 'designer', header: 'Designer', hideBelow: 'md', sort: (p) => members.get(p.designerId)?.name ?? '', cell: (p) => <MemberChip member={members.get(p.designerId)} /> },
    { id: 'due', header: 'Due', hideBelow: 'md', sort: (p) => p.dueDate ?? '9999', cell: (p) => <DueText date={p.dueDate} done={['delivered', 'archived', 'paid'].includes(statusOf(p))} /> },
    { id: 'updated', header: 'Updated', align: 'right', hideBelow: 'lg', sort: (p) => p.updatedAt, cell: (p) => <span className="text-muted-foreground" title={formatDate(p.updatedAt, 'datetime')}>{relativeTime(p.updatedAt)}</span> },
  ]

  const exportCsv = () =>
    downloadCsv(
      'drawing-projects.csv',
      ['Number', 'Title', 'Customer', 'Status', 'Template', 'Length (mm)', 'Width (mm)', 'Height (mm)', 'Designer', 'Due', 'Updated'],
      (selected.length ? rows.filter((r) => selected.includes(r.id)) : rows).map((p) => [p.number, p.title, clients.get(p.clientId)?.company ?? '', STATUS_META[statusOf(p)].label, tplName.get(p.templateId ?? '') ?? '', p.summary.length, p.summary.width, Math.round(p.summary.height), members.get(p.designerId)?.name ?? '', p.dueDate ?? '', p.updatedAt]),
    )
  const assign = (field: 'designerId' | 'reviewerId', memberId: string) => {
    const ok = run(() => selected.forEach((id) => update(id, { [field]: memberId }, user.id)), `${selected.length} project${selected.length === 1 ? '' : 's'} updated`)
    if (ok.ok) setSelected([])
  }
  const archivedSelected = selected.filter((id) => projects.find((p) => p.id === id)?.status === 'archived')

  return (
    <>
      <PageHeader
        title="Drawing projects"
        description="Every design in the Studio with its customer, lifecycle status and deadline."
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
              <Download /> Export CSV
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
      <Card>
        <StatusTabs
          value={tab}
          onChange={(t) => {
            setTab(t)
            setStatus('all')
            if (params.get('status')) setParams({}, { replace: true })
          }}
          tabs={[
            { value: 'all', label: 'All', count: projects.length },
            { value: 'active', label: 'In design', count: byTab('active').length },
            { value: 'review', label: 'In review', count: byTab('review').length },
            { value: 'commercial', label: 'Approved & commercial', count: byTab('commercial').length },
            { value: 'delivered', label: 'Delivered', count: byTab('delivered').length },
            { value: 'archived', label: 'Archived', count: byTab('archived').length },
          ]}
        />
        <Toolbar className="border-t">
          <SearchField value={q} onChange={setQ} placeholder="Search number, title, customer…" />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={LIFECYCLE.map((s) => ({ value: s, label: STATUS_META[s].label }))} />
          <FilterSelect label="Category" value={category} onChange={setCategory} options={TEMPLATE_CATEGORIES.map((c) => ({ value: c, label: TEMPLATE_CATEGORY_META[c].label }))} />
          <FilterSelect label="Designer" value={designer} onChange={setDesigner} options={designers.map((m) => ({ value: m.id, label: m.name }))} />
        </Toolbar>
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-primary-soft/40 px-4 py-2.5" role="region" aria-label="Bulk actions">
            <span className="text-[13px] font-semibold">{selected.length} selected</span>
            <div className="flex flex-wrap gap-2 sm:ml-auto">
              {access.can('project.edit') && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <UserRoundCog /> Assign
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56">
                    <DropdownMenuLabel>Designer</DropdownMenuLabel>
                    {designers.map((m) => (
                      <DropdownMenuItem key={`d-${m.id}`} onSelect={() => assign('designerId', m.id)}>
                        {m.name}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuLabel>Reviewer</DropdownMenuLabel>
                    {designers.map((m) => (
                      <DropdownMenuItem key={`r-${m.id}`} onSelect={() => assign('reviewerId', m.id)}>
                        {m.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <Button variant="outline" size="sm" onClick={exportCsv}>
                <Download /> Export
              </Button>
              {access.can('project.archive') && archivedSelected.length > 0 && (
                <Button variant="outline" size="sm" onClick={() => run(() => archivedSelected.forEach((id) => restore(id, user.id)), `${archivedSelected.length} restored`)}>
                  <ArchiveRestore /> Restore
                </Button>
              )}
              {access.can('project.archive') && archivedSelected.length < selected.length && (
                <Button variant="danger-outline" size="sm" onClick={() => setConfirmArchive(true)}>
                  <Archive /> Archive
                </Button>
              )}
              <Button variant="ghost" size="icon-sm" onClick={() => setSelected([])} aria-label="Clear selection">
                <X />
              </Button>
            </div>
          </div>
        )}
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(p) => p.id}
          onRowClick={(p) => navigate(`/admin/studio/projects/${p.id}`)}
          initialSort={{ id: 'updated', dir: 'desc' }}
          caption="Drawing projects"
          mobileCard={(p) => (
            <div className="grid gap-1.5">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">{p.title}</p>
                <ProjectStatusBadge status={statusOf(p)} size="sm" />
              </div>
              <p className="text-xs text-muted-foreground">
                <span className="tabular-nums">{p.number}</span> · {clients.get(p.clientId)?.company}
              </p>
              <p className="text-xs text-muted-foreground">
                Due <DueText date={p.dueDate} /> · updated {relativeTime(p.updatedAt)}
              </p>
            </div>
          )}
          empty={{
            icon: projects.length ? <DraftingCompass /> : <PencilRuler />,
            title: projects.length ? 'No projects match' : 'No drawing projects yet',
            description: projects.length ? 'Change the filters or search to see more projects.' : 'Start a design from a template or from a blank frame.',
            action: !projects.length && access.can('project.create') ? (
              <Button asChild>
                <Link to="/admin/studio/new">
                  <Plus /> New design
                </Link>
              </Button>
            ) : undefined,
          }}
        />
      </Card>
      <ConfirmDialog
        open={confirmArchive}
        onOpenChange={setConfirmArchive}
        title={`Archive ${selected.length - archivedSelected.length} project${selected.length - archivedSelected.length === 1 ? '' : 's'}?`}
        description="Archived projects become read-only. Their revisions, orders and deliverables are kept and you can restore them later."
        confirmLabel="Archive"
        tone="danger"
        onConfirm={() => {
          const ids = selected.filter((id) => !archivedSelected.includes(id))
          if (run(() => archive(ids, user.id), 'Archived').ok) setSelected([])
        }}
      />
    </>
  )
}
