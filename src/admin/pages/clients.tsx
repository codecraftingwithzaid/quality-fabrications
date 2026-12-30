import * as React from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Building2, Download, Plus } from 'lucide-react'
import type { Client } from '@/data/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Avatar, Card } from '@/components/ui/surface'
import { relativeTime, todayKey } from '@/lib/dates'
import { buildInvoiceRows } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { formatINRCompact, sum } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { Money, PageHeader } from '../components/bits'
import { ClientFormSheet } from '../components/client-form'
import { DataTable, type Column } from '../components/data-table'
import { downloadCsv, FilterSelect, SearchField, Toolbar } from '../components/filters'
import { useCurrentUser } from '../lib/session'

interface ClientRow {
  client: Client
  invoiced: number
  outstanding: number
  projects: number
  activeProjects: number
  lastActivity: string
}

export default function ClientsPage() {
  useAdminTitle('Clients')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const clients = useBusiness((s) => s.clients)
  const invoices = useBusiness((s) => s.invoices)
  const payments = useBusiness((s) => s.payments)
  const projects = useBusiness((s) => s.projects)
  const quotations = useBusiness((s) => s.quotations)
  const addClient = useBusiness((s) => s.addClient)
  const user = useCurrentUser()
  const [q, setQ] = React.useState('')
  const [industry, setIndustry] = React.useState('all')
  const [stateFilter, setStateFilter] = React.useState('all')

  const rows: ClientRow[] = React.useMemo(() => {
    const inv = buildInvoiceRows(invoices, clients, payments)
    return clients.map((c) => {
      const mine = inv.filter((r) => r.invoice.clientId === c.id && r.invoice.status !== 'draft')
      const dates = [c.createdAt, ...quotations.filter((x) => x.clientId === c.id).map((x) => x.updatedAt), ...mine.map((r) => r.invoice.updatedAt), ...payments.filter((p) => p.clientId === c.id).map((p) => p.createdAt)]
      return {
        client: c,
        invoiced: sum(mine, (r) => r.totals.grandTotal),
        outstanding: sum(mine, (r) => r.balance),
        projects: projects.filter((p) => p.clientId === c.id).length,
        activeProjects: projects.filter((p) => p.clientId === c.id && p.stage < 7).length,
        lastActivity: dates.sort().at(-1) ?? c.createdAt,
      }
    })
  }, [clients, invoices, payments, projects, quotations])

  const industries = Array.from(new Set(clients.map((c) => c.industry).filter(Boolean))).sort()
  const states = Array.from(new Set(clients.map((c) => c.billing.state))).sort()
  const filtered = rows
    .filter((r) => industry === 'all' || r.client.industry === industry)
    .filter((r) => stateFilter === 'all' || r.client.billing.state === stateFilter)
    .filter((r) => {
      const t = q.trim().toLowerCase()
      return !t || [r.client.company, r.client.contactName, r.client.code, r.client.gstin, r.client.billing.city, r.client.phone].some((v) => v.toLowerCase().includes(t))
    })

  const columns: Column<ClientRow>[] = [
    {
      id: 'company',
      header: 'Client',
      sort: (r) => r.client.company,
      cell: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={r.client.company} size="md" />
          <div className="min-w-0 leading-tight">
            <p className="max-w-[18rem] truncate font-semibold">{r.client.company}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {r.client.code} · {r.client.industry || 'Industry not set'}
            </p>
          </div>
        </div>
      ),
    },
    { id: 'contact', header: 'Contact', hideBelow: 'lg', sort: (r) => r.client.contactName, cell: (r) => <div className="leading-tight"><p className="max-w-[12rem] truncate">{r.client.contactName}</p><p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{r.client.phone}</p></div> },
    { id: 'location', header: 'Location', hideBelow: 'xl', sort: (r) => r.client.billing.city, cell: (r) => <span className="whitespace-nowrap">{r.client.billing.city}, {r.client.billing.stateCode}</span> },
    { id: 'gstin', header: 'GSTIN', hideBelow: 'xl', cell: (r) => (r.client.gstin ? <span className="text-[12.5px] tabular-nums">{r.client.gstin}</span> : <Badge tone="warning" size="sm">Missing</Badge>) },
    { id: 'projects', header: 'Projects', align: 'center', hideBelow: 'lg', sort: (r) => r.projects, cell: (r) => <span className="tabular-nums">{r.activeProjects ? <span className="font-semibold">{r.activeProjects} active</span> : r.projects || '—'}</span> },
    { id: 'invoiced', header: 'Invoiced', align: 'right', sort: (r) => r.invoiced, cell: (r) => <Money value={r.invoiced} compact muted={!r.invoiced} /> },
    { id: 'outstanding', header: 'Outstanding', align: 'right', sort: (r) => r.outstanding, cell: (r) => <Money value={r.outstanding} compact className={r.outstanding ? 'font-semibold' : ''} muted={!r.outstanding} /> },
    { id: 'activity', header: 'Last activity', hideBelow: 'xl', sort: (r) => r.lastActivity, cell: (r) => <span className="text-[13px] whitespace-nowrap text-muted-foreground">{relativeTime(r.lastActivity)}</span> },
  ]

  return (
    <>
      <PageHeader
        title="Clients"
        description={`${clients.length} clients · ${formatINRCompact(sum(rows, (r) => r.outstanding))} outstanding across all accounts.`}
        actions={
          <>
            <Button variant="outline" onClick={() => downloadCsv(`clients-${todayKey()}.csv`, ['Code', 'Company', 'Contact', 'Phone', 'Email', 'GSTIN', 'City', 'State', 'Invoiced', 'Outstanding'], filtered.map((r) => [r.client.code, r.client.company, r.client.contactName, r.client.phone, r.client.email, r.client.gstin, r.client.billing.city, r.client.billing.state, r.invoiced, r.outstanding]))}>
              <Download /> <span className="hidden sm:inline">Export</span>
            </Button>
            <Button onClick={() => setParams({ new: '1' })}>
              <Plus /> Add client
            </Button>
          </>
        }
      />
      <Card>
        <Toolbar>
          <SearchField value={q} onChange={setQ} placeholder="Search company, contact, GSTIN, city…" className="sm:w-80" />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <FilterSelect label="Industry" value={industry} onChange={setIndustry} options={industries.map((i) => ({ value: i, label: i }))} />
            <FilterSelect label="State" value={stateFilter} onChange={setStateFilter} options={states.map((s) => ({ value: s, label: s }))} />
          </div>
          <p className="text-[13px] text-muted-foreground sm:ml-auto">{filtered.length} shown</p>
        </Toolbar>
        <DataTable
          caption="Clients"
          rows={filtered}
          columns={columns}
          rowKey={(r) => r.client.id}
          onRowClick={(r) => navigate(`/admin/clients/${r.client.id}`)}
          initialSort={{ id: 'activity', dir: 'desc' }}
          empty={{ icon: <Building2 />, title: 'No clients found', description: 'Try a different search or add a client.' }}
          mobileCard={(r) => (
            <div className="flex items-center gap-3">
              <Avatar name={r.client.company} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold">{r.client.company}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {r.client.contactName} · {r.client.billing.city}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <Money value={r.outstanding} compact className="text-[13px] font-semibold" muted={!r.outstanding} />
                <p className="text-[11px] text-muted-foreground">outstanding</p>
              </div>
            </div>
          )}
        />
      </Card>
      <ClientFormSheet
        open={params.get('new') === '1'}
        onOpenChange={(o) => !o && setParams({}, { replace: true })}
        title="Add client"
        onSubmit={(d) => {
          const c = addClient(d, user.id)
          setParams({}, { replace: true })
          toast.success(`${c.company} added`, { action: { label: 'Open', onClick: () => navigate(`/admin/clients/${c.id}`) } })
        }}
      />
    </>
  )
}
