import * as React from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import { toast } from 'sonner'
import { Download, Inbox, Kanban, Paperclip, Plus, Table2 } from 'lucide-react'
import { LEAD_SOURCES, LEAD_STATUSES, type Enquiry, type LeadStatus } from '@/data/types'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/controls'
import { Card } from '@/components/ui/surface'
import { dayKey, diffDays, formatDate, relativeTime, todayKey } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { leadStatusMeta } from '@/lib/status'
import { cn, formatINRCompact, sum } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useUi } from '@/store/ui-store'
import { DueText, MemberChip, PageHeader } from '../components/bits'
import { DataTable, type Column } from '../components/data-table'
import { ContactActions, LeadStatusMenu, NewEnquiryDialog, toneBar } from '../components/enquiry-bits'
import { downloadCsv, FilterSelect, SearchField, Toolbar } from '../components/filters'
import { useCurrentUser, useTeamLookup } from '../lib/session'

type FollowFilter = 'all' | 'overdue' | 'today' | 'week'

export default function EnquiriesPage() {
  useAdminTitle('Enquiries & Leads')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const enquiries = useBusiness((s) => s.enquiries)
  const team = useBusiness((s) => s.team)
  const members = useTeamLookup()
  const view = useUi((s) => s.enquiryView)
  const setView = useUi((s) => s.setEnquiryView)
  const [q, setQ] = React.useState('')
  const [status, setStatus] = React.useState(params.get('status') ?? 'all')
  const [source, setSource] = React.useState('all')
  const [assignee, setAssignee] = React.useState('all')
  const [follow, setFollow] = React.useState<FollowFilter>('all')
  const newOpen = params.get('new') === '1'

  const filtered = React.useMemo(() => {
    const term = q.trim().toLowerCase()
    const today = todayKey()
    return enquiries
      .filter((e) => (status === 'all' ? true : e.status === status))
      .filter((e) => (source === 'all' ? true : e.source === source))
      .filter((e) => (assignee === 'all' ? true : assignee === 'none' ? !e.assigneeId : e.assigneeId === assignee))
      .filter((e) => {
        if (follow === 'all') return true
        if (!e.followUp || e.status === 'won' || e.status === 'lost') return false
        const d = diffDays(e.followUp, today)
        return follow === 'overdue' ? d < 0 : follow === 'today' ? d === 0 : d >= 0 && d <= 7
      })
      .filter((e) => !term || [e.ref, e.name, e.company, e.phone, e.email, e.service, e.location].some((v) => v.toLowerCase().includes(term)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [enquiries, q, status, source, assignee, follow])

  const openCount = enquiries.filter((e) => e.status !== 'won' && e.status !== 'lost').length
  const pipelineValue = sum(enquiries.filter((e) => e.status !== 'won' && e.status !== 'lost'), (e) => e.estimatedValue ?? 0)

  const columns: Column<Enquiry>[] = [
    {
      id: 'received',
      header: 'Received',
      sort: (e) => e.createdAt,
      cell: (e) => (
        <div className="leading-tight whitespace-nowrap">
          <p className="font-semibold tabular-nums">{e.ref}</p>
          <p className="mt-0.5 text-xs text-muted-foreground" title={formatDate(e.createdAt, 'datetime')}>
            {relativeTime(e.createdAt)}
          </p>
        </div>
      ),
    },
    {
      id: 'contact',
      header: 'Contact',
      sort: (e) => e.company || e.name,
      cell: (e) => (
        <div className="max-w-[16rem] min-w-0 leading-tight">
          <p className="truncate font-semibold">{e.company || e.name}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {e.name} · {e.location}
          </p>
        </div>
      ),
    },
    {
      id: 'service',
      header: 'Requirement',
      hideBelow: 'lg',
      cell: (e) => (
        <div className="max-w-[15rem] min-w-0 leading-tight">
          <p className="truncate">{e.service}</p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
            {e.source}
            {e.attachments.length > 0 && (
              <span className="inline-flex items-center gap-0.5" title={`${e.attachments.length} attachment(s)`}>
                · <Paperclip className="size-3" aria-hidden />
                {e.attachments.length}
              </span>
            )}
          </p>
        </div>
      ),
    },
    { id: 'status', header: 'Status', sort: (e) => LEAD_STATUSES.indexOf(e.status), cell: (e) => <LeadStatusMenu enquiry={e} /> },
    { id: 'owner', header: 'Owner', hideBelow: 'xl', sort: (e) => members.get(e.assigneeId ?? '')?.name ?? 'zz', cell: (e) => <MemberChip member={e.assigneeId ? members.get(e.assigneeId) : undefined} /> },
    { id: 'follow', header: 'Follow-up', sort: (e) => e.followUp ?? '9999', cell: (e) => <DueText date={e.followUp} done={e.status === 'won' || e.status === 'lost'} /> },
    { id: 'value', header: 'Est. value', align: 'right', hideBelow: 'lg', sort: (e) => e.estimatedValue ?? 0, cell: (e) => <span className="tabular-nums">{e.estimatedValue ? formatINRCompact(e.estimatedValue) : '—'}</span> },
    { id: 'actions', header: <span className="sr-only">Actions</span>, align: 'right', cell: (e) => <ContactActions enquiry={e} compact /> },
  ]

  const exportCsv = () =>
    downloadCsv(
      `enquiries-${todayKey()}.csv`,
      ['Ref', 'Received', 'Name', 'Company', 'Phone', 'Email', 'Service', 'Location', 'Source', 'Status', 'Owner', 'Follow-up', 'Estimated value'],
      filtered.map((e) => [e.ref, dayKey(e.createdAt), e.name, e.company, e.phone, e.email, e.service, e.location, e.source, leadStatusMeta[e.status].label, members.get(e.assigneeId ?? '')?.name ?? '', e.followUp ?? '', e.estimatedValue ?? '']),
    )

  return (
    <>
      <PageHeader
        title="Enquiries & Leads"
        description={`${openCount} open leads worth an estimated ${formatINRCompact(pipelineValue)} in the pipeline.`}
        actions={
          <>
            <Segmented
              ariaLabel="View"
              value={view}
              onValueChange={setView}
              options={[
                { value: 'table', label: 'Table', icon: <Table2 /> },
                { value: 'board', label: 'Pipeline', icon: <Kanban /> },
              ]}
            />
            <Button variant="outline" onClick={exportCsv}>
              <Download /> <span className="hidden sm:inline">Export</span>
            </Button>
            <Button onClick={() => setParams({ new: '1' })}>
              <Plus /> New enquiry
            </Button>
          </>
        }
      />

      <Card className={cn(view === 'board' && 'border-0 bg-transparent shadow-none')}>
        <Toolbar className={cn(view === 'board' && 'rounded-lg border border-border bg-card')}>
          <SearchField value={q} onChange={setQ} placeholder="Search name, company, ref, phone…" className="sm:w-80" />
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {view === 'table' && (
              <FilterSelect label="Status" value={status} onChange={setStatus} options={LEAD_STATUSES.map((s) => ({ value: s, label: leadStatusMeta[s].label }))} />
            )}
            <FilterSelect label="Source" value={source} onChange={setSource} options={LEAD_SOURCES.map((s) => ({ value: s, label: s }))} />
            <FilterSelect label="Owner" value={assignee} onChange={setAssignee} options={[{ value: 'none', label: 'Unassigned' }, ...team.filter((m) => m.status === 'active').map((m) => ({ value: m.id, label: m.name }))]} />
            <FilterSelect
              label="Follow-up"
              value={follow}
              onChange={(v) => setFollow(v as FollowFilter)}
              allLabel="Any"
              options={[
                { value: 'overdue', label: 'Overdue' },
                { value: 'today', label: 'Due today' },
                { value: 'week', label: 'Next 7 days' },
              ]}
            />
          </div>
          <p className="text-[13px] text-muted-foreground tabular-nums sm:ml-auto">{filtered.length} shown</p>
        </Toolbar>

        {view === 'table' ? (
          <DataTable
            caption="Enquiries"
            rows={filtered}
            columns={columns}
            rowKey={(e) => e.id}
            onRowClick={(e) => navigate(`/admin/enquiries/${e.id}`)}
            initialSort={{ id: 'received', dir: 'desc' }}
            pageSize={20}
            empty={{ icon: <Inbox />, title: 'No enquiries match', description: 'Clear the filters or search for something else.', action: <Button variant="outline" size="sm" onClick={() => { setQ(''); setStatus('all'); setSource('all'); setAssignee('all'); setFollow('all') }}>Clear filters</Button> }}
            mobileCard={(e) => (
              <div className="grid gap-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold">{e.company || e.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {e.ref} · {e.service}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{relativeTime(e.createdAt)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="pointer-events-none">
                    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold')}>
                      <span className={cn('size-2 rounded-full', toneBar[leadStatusMeta[e.status].tone])} aria-hidden />
                      {leadStatusMeta[e.status].label}
                    </span>
                  </span>
                  <span className="text-xs">{e.followUp ? <DueText date={e.followUp} done={e.status === 'won' || e.status === 'lost'} /> : <span className="text-subtle-foreground">No follow-up</span>}</span>
                </div>
              </div>
            )}
          />
        ) : (
          <PipelineBoard enquiries={filtered} />
        )}
      </Card>

      <NewEnquiryDialog open={newOpen} onOpenChange={(o) => !o && setParams({}, { replace: true })} />
    </>
  )
}

/* ------------------------------------------------------------- Pipeline */

function PipelineBoard({ enquiries }: { enquiries: Enquiry[] }) {
  const setStatus = useBusiness((s) => s.setEnquiryStatus)
  const user = useCurrentUser()
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }), useSensor(KeyboardSensor))
  const active = enquiries.find((e) => e.id === activeId)

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id))
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null)
    const to = e.over?.id as LeadStatus | undefined
    const enquiry = enquiries.find((x) => x.id === e.active.id)
    if (!to || !enquiry || enquiry.status === to) return
    setStatus(enquiry.id, to, user.id, to === 'lost' ? 'Not specified' : undefined)
    toast.success(`${enquiry.ref} moved to ${leadStatusMeta[to].label}`)
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        announcements: {
          onDragStart: ({ active: a }) => `Picked up enquiry ${enquiries.find((x) => x.id === a.id)?.ref ?? ''}.`,
          onDragOver: ({ over }) => (over ? `Over ${leadStatusMeta[over.id as LeadStatus].label}.` : 'Not over a stage.'),
          onDragEnd: ({ over }) => (over ? `Moved to ${leadStatusMeta[over.id as LeadStatus].label}.` : 'Dropped without moving.'),
          onDragCancel: () => 'Move cancelled.',
        },
      }}
    >
      <div className="thin-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0 lg:snap-none">
        {LEAD_STATUSES.map((st) => (
          <PipelineColumn key={st} status={st} items={enquiries.filter((e) => e.status === st)} />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 220, easing: 'cubic-bezier(0.22,1,0.36,1)' }}>{active ? <LeadCard enquiry={active} overlay /> : null}</DragOverlay>
    </DndContext>
  )
}

function PipelineColumn({ status, items }: { status: LeadStatus; items: Enquiry[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  const meta = leadStatusMeta[status]
  return (
    <section ref={setNodeRef} aria-label={`${meta.label}: ${items.length}`} className={cn('flex w-[min(84vw,18rem)] shrink-0 snap-start flex-col rounded-lg border bg-muted/50 transition-colors', isOver ? 'border-primary/60 bg-primary-soft/40' : 'border-border')}>
      <header className="sticky top-0 grid gap-1 rounded-t-lg border-b border-border bg-card/90 px-3 py-2.5 backdrop-blur">
        <span className={cn('h-0.5 w-8 rounded-full', toneBar[meta.tone])} aria-hidden />
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="truncate text-[13px] font-semibold">{meta.label}</h2>
          <span className="text-xs font-semibold text-muted-foreground tabular-nums">{items.length}</span>
        </div>
        <p className="text-[11.5px] text-muted-foreground tabular-nums">{formatINRCompact(sum(items, (e) => e.estimatedValue ?? 0))} est.</p>
      </header>
      <div className="grid min-h-40 content-start gap-2 p-2">
        {items.map((e) => (
          <DraggableLead key={e.id} enquiry={e} />
        ))}
        {items.length === 0 && <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-subtle-foreground">Drop a lead here</p>}
      </div>
    </section>
  )
}

function DraggableLead({ enquiry }: { enquiry: Enquiry }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: enquiry.id })
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} className={cn('touch-manipulation outline-none focus-visible:ring-3 focus-visible:ring-ring/30 rounded-md', isDragging && 'opacity-40')} aria-roledescription="Draggable lead">
      <LeadCard enquiry={enquiry} />
    </div>
  )
}

function LeadCard({ enquiry, overlay }: { enquiry: Enquiry; overlay?: boolean }) {
  const navigate = useNavigate()
  const members = useTeamLookup()
  return (
    <article
      onClick={() => !overlay && navigate(`/admin/enquiries/${enquiry.id}`)}
      className={cn('cursor-grab rounded-md border border-border bg-card p-3 shadow-card transition-shadow hover:border-border-strong active:cursor-grabbing', overlay && 'rotate-[1.5deg] shadow-overlay')}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[13px] leading-snug font-semibold">{enquiry.company || enquiry.name}</p>
        <span className="shrink-0 text-[11px] text-subtle-foreground tabular-nums">{enquiry.ref.replace('QF-ENQ-', '#')}</span>
      </div>
      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{enquiry.service}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <MemberChip member={enquiry.assigneeId ? members.get(enquiry.assigneeId) : undefined} showName={false} />
        <div className="flex items-center gap-2 text-[11.5px]">
          {enquiry.followUp && enquiry.status !== 'won' && enquiry.status !== 'lost' && <DueText date={enquiry.followUp} />}
          <span className="font-semibold tabular-nums">{enquiry.estimatedValue ? formatINRCompact(enquiry.estimatedValue) : ''}</span>
        </div>
      </div>
      <div className="mt-2 flex justify-end" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
        <LeadStatusMenu enquiry={enquiry} align="end" />
      </div>
    </article>
  )
}
