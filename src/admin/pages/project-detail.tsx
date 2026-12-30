import * as React from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Building2, Check, CircleDot, FileText, MapPin, ReceiptText, Upload } from 'lucide-react'
import { PROJECT_STAGES, type ProjectHealth } from '@/data/types'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/input'
import { Progress } from '@/components/ui/controls'
import { Card, CardContent, CardHeader, EmptyState } from '@/components/ui/surface'
import { diffDays, formatDate, todayKey } from '@/lib/dates'
import { buildInvoiceRows } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { invoiceStatusMeta, projectHealthKey, projectHealthMeta } from '@/lib/status'
import { cn, formatBytes, formatINRCompact, formatNumber } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { KpiCard, MemberChip, PageHeader } from '../components/bits'
import { useCurrentUser, useTeamLookup } from '../lib/session'
import AdminNotFound from './admin-not-found'

export default function ProjectDetailPage() {
  const { id } = useParams()
  const project = useBusiness((s) => s.projects.find((p) => p.id === id))
  const clients = useBusiness((s) => s.clients)
  const quotations = useBusiness((s) => s.quotations)
  const invoices = useBusiness((s) => s.invoices)
  const payments = useBusiness((s) => s.payments)
  const documents = useBusiness((s) => s.documents)
  const advance = useBusiness((s) => s.advanceProject)
  const setHealth = useBusiness((s) => s.setProjectHealth)
  const addDocuments = useBusiness((s) => s.addDocuments)
  const user = useCurrentUser()
  const members = useTeamLookup()
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const fileRef = React.useRef<HTMLInputElement>(null)
  useAdminTitle(project?.name ?? 'Project')
  if (!project) return <AdminNotFound />

  const client = clients.find((c) => c.id === project.clientId)
  const quotation = quotations.find((q) => q.id === project.quotationId)
  const invRows = buildInvoiceRows(invoices.filter((i) => i.projectId === project.id), clients, payments)
  const docs = documents.filter((d) => d.projectId === project.id)
  const done = project.stage >= 7
  const daysLeft = diffDays(project.expectedCompletion, todayKey())
  const progress = (project.stage / 7) * 100

  return (
    <>
      <PageHeader
        back={{ to: '/admin/projects', label: 'Projects' }}
        title={project.name}
        meta={
          <>
            <span className="text-[13px] font-semibold tabular-nums">{project.code}</span>
            <StatusBadge meta={projectHealthMeta[projectHealthKey(project)]} />
            {client && (
              <Link to={`/admin/clients/${client.id}`} className="inline-flex items-center gap-1.5 text-[13px] font-semibold hover:underline">
                <Building2 className="size-3.5 text-muted-foreground" /> {client.company}
              </Link>
            )}
            <span className="inline-flex items-center gap-1 text-[13px] text-muted-foreground">
              <MapPin className="size-3.5" /> {project.location}
            </span>
          </>
        }
        actions={
          <>
            {!done && (
              <label className="flex items-center gap-2 text-[13px] font-semibold">
                <span className="text-muted-foreground">Health</span>
                <NativeSelect
                  value={project.health}
                  onChange={(e) => {
                    setHealth(project.id, e.target.value as ProjectHealth)
                    toast.success(`Health set to ${projectHealthMeta[e.target.value as ProjectHealth].label}`)
                  }}
                  className="h-9 w-36"
                >
                  {(['on_track', 'at_risk', 'delayed', 'on_hold'] as ProjectHealth[]).map((h) => (
                    <option key={h} value={h}>
                      {projectHealthMeta[h].label}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            )}
            {!done && (
              <Button onClick={() => setConfirmOpen(true)}>
                <Check /> Complete “{PROJECT_STAGES[project.stage]}”
              </Button>
            )}
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Contract value" value={formatINRCompact(project.value)} sub="before GST" hint="Taxable value agreed for this project." />
        <KpiCard label="Progress" value={`${Math.round(progress)}%`} sub={PROJECT_STAGES[project.stage]} hint="Share of the eight stages completed." />
        <KpiCard label="Tonnage" value={project.tonnage ? `${formatNumber(project.tonnage, project.tonnage % 1 ? 1 : 0)} MT` : '—'} sub="fabricated steel" hint="Approximate steel weight for this job." />
        <KpiCard label={done ? 'Completed' : 'Expected completion'} value={formatDate(done ? project.stages[7]?.completedAt : project.expectedCompletion, 'short')} sub={done ? 'handed over' : <span className={daysLeft < 0 ? 'font-semibold text-danger' : ''}>{daysLeft < 0 ? `${-daysLeft} days late` : `${daysLeft} days left`}</span>} hint="Target handover date agreed with the client." />
      </div>

      <Card className="mb-4">
        <CardHeader title="Milestones" description="Planned versus actual completion for each fabrication stage" action={<span className="w-40"><Progress value={progress} label="Overall progress" /></span>} />
        <CardContent>
          <ol className="relative grid gap-0 lg:grid-cols-8 lg:gap-3">
            <span aria-hidden className="absolute top-3 right-[6%] left-[6%] hidden h-px bg-border lg:block" />
            <span aria-hidden className="absolute top-3 left-[6%] hidden h-px bg-primary transition-[width] duration-700 lg:block" style={{ width: `${(Math.min(project.stage, 7) / 7) * 88}%` }} />
            {PROJECT_STAGES.map((stage, i) => {
              const rec = project.stages[i]
              const isDone = !!rec?.completedAt && (i < project.stage || done)
              const current = i === project.stage && !done
              const late = isDone && rec?.completedAt && rec.completedAt > rec.plannedEnd ? diffDays(rec.completedAt, rec.plannedEnd) : 0
              const overdue = current && rec && rec.plannedEnd < todayKey()
              return (
                <li key={stage} className="relative grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3 pb-6 last:pb-0 lg:block lg:pb-0">
                  {i < 7 && <span aria-hidden className={cn('absolute top-6 bottom-0 left-[11px] w-px lg:hidden', isDone ? 'bg-primary' : 'bg-border')} />}
                  <span className={cn('relative z-10 grid size-6 place-items-center rounded-full border-2 bg-card', isDone ? 'border-primary bg-primary text-primary-foreground' : current ? 'border-primary text-primary' : 'border-border-strong text-subtle-foreground')}>
                    {isDone ? <Check className="size-3.5" strokeWidth={3} /> : current ? <CircleDot className="size-3.5" /> : <span className="text-[10px] font-bold">{i + 1}</span>}
                  </span>
                  <div className="lg:mt-3">
                    <p className={cn('text-[13px] leading-snug font-semibold', !isDone && !current && 'text-muted-foreground')}>{stage}</p>
                    <p className="mt-1 text-xs text-muted-foreground tabular-nums">Plan {formatDate(rec?.plannedEnd, 'short')}</p>
                    {isDone && (
                      <p className={cn('text-xs font-medium tabular-nums', late ? 'text-warning' : 'text-success')}>
                        Done {formatDate(rec?.completedAt, 'short')}
                        {late ? ` · +${late}d` : ''}
                      </p>
                    )}
                    {current && <p className={cn('text-xs font-semibold', overdue ? 'text-danger' : 'text-primary')}>{overdue ? 'Behind plan' : 'In progress'}</p>}
                    {rec?.note && <p className="mt-1 text-xs text-muted-foreground italic">{rec.note}</p>}
                  </div>
                </li>
              )
            })}
          </ol>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader title="Project information" />
          <CardContent className="grid gap-4 text-[13.5px]">
            <p className="leading-relaxed">{project.description || 'No description yet.'}</p>
            <dl className="grid grid-cols-2 gap-4 border-t border-border pt-4">
              <div>
                <dt className="text-xs text-muted-foreground">Project manager</dt>
                <dd className="mt-1">
                  <MemberChip member={members.get(project.managerId)} size="sm" />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Start date</dt>
                <dd className="mt-1 font-semibold">{formatDate(project.startDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Quotation</dt>
                <dd className="mt-1 font-semibold">
                  {quotation ? (
                    <Link to={`/admin/quotations/${quotation.id}`} className="tabular-nums hover:underline">
                      {quotation.number}
                    </Link>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Expected completion</dt>
                <dd className="mt-1 font-semibold">{formatDate(project.expectedCompletion)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader
            title="Documents"
            description={`${docs.length} file(s)`}
            action={
              <>
                <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
                  <Upload /> Upload
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  className="sr-only"
                  aria-label="Upload project documents"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? [])
                    if (!files.length) return
                    addDocuments(files.map((f) => ({ name: f.name, kind: f.type.startsWith('image/') ? 'Site photo' : 'Drawing', size: f.size, mime: f.type, uploadedAt: new Date().toISOString(), uploadedBy: user.id, clientId: project.clientId, projectId: project.id, url: URL.createObjectURL(f) })))
                    toast.success(`${files.length} file(s) added to ${project.code}`)
                    e.target.value = ''
                  }}
                />
              </>
            }
          />
          {docs.length === 0 ? (
            <EmptyState icon={<FileText />} title="No documents yet" className="py-8" />
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded bg-muted text-[9px] font-bold text-muted-foreground uppercase">{d.name.split('.').pop()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{d.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {d.kind} · {formatBytes(d.size)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="Invoices" />
          {invRows.length === 0 ? (
            <EmptyState icon={<ReceiptText />} title="Not invoiced yet" className="py-8" />
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {invRows.map((r) => (
                <li key={r.invoice.id}>
                  <Link to={`/admin/invoices/${r.invoice.id}`} className="grid gap-1 px-5 py-3 hover:bg-hover/60">
                    <span className="text-[13px] font-semibold tabular-nums">{r.invoice.number}</span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground tabular-nums">{formatINRCompact(r.totals.grandTotal)}</span>
                      <StatusBadge meta={invoiceStatusMeta[r.status]} size="sm" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        tone="primary"
        title={`Complete “${PROJECT_STAGES[project.stage]}”?`}
        description={project.stage === 6 ? 'This marks delivery complete and closes the project.' : `The project moves to “${PROJECT_STAGES[project.stage + 1]}”. Today’s date is recorded as the completion date.`}
        confirmLabel="Mark complete"
        onConfirm={() => {
          advance(project.id, user.id)
          toast.success(project.stage === 6 ? 'Project completed' : `Moved to ${PROJECT_STAGES[project.stage + 1]}`)
        }}
      />
    </>
  )
}
