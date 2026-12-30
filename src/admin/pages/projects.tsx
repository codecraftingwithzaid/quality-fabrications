import * as React from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { FolderKanban, Kanban, Plus, Table2 } from 'lucide-react'
import { PROJECT_STAGES, type Project } from '@/data/types'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress, Segmented } from '@/components/ui/controls'
import { Card } from '@/components/ui/surface'
import { formatDate } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { projectHealthKey as healthKey, projectHealthMeta } from '@/lib/status'
import { cn, formatINRCompact, formatNumber, sum } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { DueText, KpiCard, MemberChip, Money, PageHeader } from '../components/bits'
import { DataTable, type Column } from '../components/data-table'
import { FilterSelect, SearchField, Toolbar } from '../components/filters'
import { NewProjectDialog } from '../components/project-dialog'
import { useClientLookup, useTeamLookup } from '../lib/session'

export default function ProjectsPage() {
  useAdminTitle('Projects')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const projects = useBusiness((s) => s.projects)
  const team = useBusiness((s) => s.team)
  const clients = useClientLookup()
  const members = useTeamLookup()
  const [view, setView] = React.useState<'board' | 'table'>('board')
  const [q, setQ] = React.useState('')
  const [health, setHealth] = React.useState('all')
  const [manager, setManager] = React.useState('all')

  const filtered = projects
    .filter((p) => health === 'all' || healthKey(p) === health)
    .filter((p) => manager === 'all' || p.managerId === manager)
    .filter((p) => {
      const t = q.trim().toLowerCase()
      return !t || [p.name, p.code, clients.get(p.clientId)?.company ?? '', p.location].some((v) => v.toLowerCase().includes(t))
    })
  const active = projects.filter((p) => p.stage < 7)
  const risky = active.filter((p) => p.health === 'at_risk' || p.health === 'delayed')

  const columns: Column<Project>[] = [
    { id: 'name', header: 'Project', sort: (p) => p.name, cell: (p) => <div className="max-w-[20rem] min-w-0 leading-tight"><p className="truncate font-semibold">{p.name}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{p.code} · {clients.get(p.clientId)?.company}</p></div> },
    { id: 'stage', header: 'Stage', sort: (p) => p.stage, cell: (p) => <div className="grid w-44 gap-1.5"><span className="flex justify-between text-[12px] text-muted-foreground"><span className="truncate">{PROJECT_STAGES[p.stage]}</span><span className="tabular-nums">{Math.round((p.stage / 7) * 100)}%</span></span><Progress value={(p.stage / 7) * 100} label="Progress" indicatorClassName={p.health === 'delayed' ? 'bg-danger' : p.health === 'at_risk' ? 'bg-warning' : undefined} /></div> },
    { id: 'health', header: 'Health', sort: (p) => healthKey(p), cell: (p) => <StatusBadge meta={projectHealthMeta[healthKey(p)]} size="sm" /> },
    { id: 'manager', header: 'Manager', hideBelow: 'xl', cell: (p) => <MemberChip member={members.get(p.managerId)} /> },
    { id: 'due', header: 'Completion', sort: (p) => p.expectedCompletion, cell: (p) => (p.stage >= 7 ? <span className="text-muted-foreground">Done {formatDate(p.stages[7]?.completedAt)}</span> : <DueText date={p.expectedCompletion} />) },
    { id: 'value', header: 'Value', align: 'right', hideBelow: 'lg', sort: (p) => p.value, cell: (p) => <Money value={p.value} compact /> },
  ]

  return (
    <>
      <PageHeader
        title="Projects"
        description="Fabrication jobs from requirement confirmation to delivery."
        actions={
          <>
            <Segmented ariaLabel="View" value={view} onValueChange={setView} options={[{ value: 'board', label: 'Stages', icon: <Kanban /> }, { value: 'table', label: 'Table', icon: <Table2 /> }]} />
            <Button onClick={() => setParams({ new: '1' })}>
              <Plus /> New project
            </Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Active projects" value={active.length} sub={`${projects.length - active.length} completed`} hint="Projects not yet completed." icon={<FolderKanban />} accent />
        <KpiCard label="Needs attention" value={risky.length} sub={<span className={risky.length ? 'font-semibold text-warning' : ''}>at risk or delayed</span>} hint="Active projects whose manager has flagged them as at risk or delayed." />
        <KpiCard label="Value in progress" value={formatINRCompact(sum(active, (p) => p.value))} sub="before GST" hint="Contract value of active projects." />
        <KpiCard label="Steel in production" value={`${formatNumber(sum(active.filter((p) => p.stage >= 2 && p.stage <= 5), (p) => p.tonnage), 1)} MT`} sub="procurement to dispatch" hint="Tonnage of projects between material procurement and dispatch." />
      </div>
      <Card className={cn(view === 'board' && 'border-0 bg-transparent shadow-none')}>
        <Toolbar className={cn(view === 'board' && 'rounded-lg border border-border bg-card')}>
          <SearchField value={q} onChange={setQ} placeholder="Search project, client, code…" />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <FilterSelect label="Health" value={health} onChange={setHealth} options={Object.entries(projectHealthMeta).map(([k, v]) => ({ value: k, label: v.label }))} />
            <FilterSelect label="Manager" value={manager} onChange={setManager} options={team.filter((m) => m.role === 'projects' || m.role === 'owner').map((m) => ({ value: m.id, label: m.name }))} />
          </div>
        </Toolbar>
        {view === 'table' ? (
          <DataTable caption="Projects" rows={filtered} columns={columns} rowKey={(p) => p.id} onRowClick={(p) => navigate(`/admin/projects/${p.id}`)} initialSort={{ id: 'due', dir: 'asc' }} empty={{ icon: <FolderKanban />, title: 'No projects match' }}
            mobileCard={(p) => (
              <div className="grid gap-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="truncate text-[14px] font-semibold">{p.name}</p><p className="truncate text-xs text-muted-foreground">{clients.get(p.clientId)?.company}</p></div>
                  <StatusBadge meta={projectHealthMeta[healthKey(p)]} size="sm" />
                </div>
                <Progress value={(p.stage / 7) * 100} label="Progress" />
                <p className="text-xs text-muted-foreground">{PROJECT_STAGES[p.stage]}</p>
              </div>
            )}
          />
        ) : (
          <div className="thin-scrollbar -mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
            {PROJECT_STAGES.map((stage, si) => {
              const items = filtered.filter((p) => p.stage === si)
              return (
                <section key={stage} aria-label={`${stage}: ${items.length}`} className="flex w-[min(80vw,16rem)] shrink-0 snap-start flex-col rounded-lg border border-border bg-muted/50">
                  <header className="flex items-baseline justify-between gap-2 border-b border-border px-3 py-2.5">
                    <h2 className="text-[12.5px] font-semibold">
                      <span className="mr-1.5 text-muted-foreground tabular-nums">{String(si + 1).padStart(2, '0')}</span>
                      {stage}
                    </h2>
                    <span className="text-xs font-semibold text-muted-foreground tabular-nums">{items.length}</span>
                  </header>
                  <div className="grid min-h-32 content-start gap-2 p-2">
                    {items.map((p) => (
                      <Link key={p.id} to={`/admin/projects/${p.id}`} className="grid gap-2 rounded-md border border-border bg-card p-3 shadow-card transition-colors hover:border-border-strong">
                        <p className="text-[13px] leading-snug font-semibold">{p.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{clients.get(p.clientId)?.company}</p>
                        <div className="flex items-center justify-between gap-2">
                          <StatusBadge meta={projectHealthMeta[healthKey(p)]} size="sm" />
                          <span className="text-[11.5px]">{p.stage < 7 ? <DueText date={p.expectedCompletion} /> : <Money value={p.value} compact />}</span>
                        </div>
                      </Link>
                    ))}
                    {items.length === 0 && <p className="px-2 py-5 text-center text-xs text-subtle-foreground">No projects</p>}
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </Card>
      <NewProjectDialog open={params.get('new') === '1'} onOpenChange={(o) => !o && setParams({}, { replace: true })} />
    </>
  )
}
