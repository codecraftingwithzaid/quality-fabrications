import * as React from 'react'
import { useNavigate } from 'react-router'
import { Download, FileText, Plus } from 'lucide-react'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/surface'
import { diffDays, formatDate, inRange, todayKey } from '@/lib/dates'
import { buildQuotationRows, type QuotationDisplayStatus, type QuotationRow } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { quotationStatusMeta } from '@/lib/status'
import { formatINRCompact, formatPercent, sum } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { DueText, KpiCard, MemberChip, Money, PageHeader } from '../components/bits'
import { DataTable, type Column } from '../components/data-table'
import { downloadCsv, SearchField, StatusTabs, Toolbar } from '../components/filters'
import { useTeamLookup } from '../lib/session'

type Tab = 'all' | QuotationDisplayStatus

export default function QuotationsPage() {
  useAdminTitle('Quotations')
  const navigate = useNavigate()
  const quotations = useBusiness((s) => s.quotations)
  const clients = useBusiness((s) => s.clients)
  const members = useTeamLookup()
  const [tab, setTab] = React.useState<Tab>('all')
  const [q, setQ] = React.useState('')
  const rows = React.useMemo(() => buildQuotationRows(quotations, clients), [quotations, clients])
  const count = (s: QuotationDisplayStatus) => rows.filter((r) => r.status === s).length

  const filtered = rows
    .filter((r) => tab === 'all' || r.status === tab)
    .filter((r) => {
      const t = q.trim().toLowerCase()
      return !t || [r.quotation.number, r.quotation.subject, r.client?.company ?? ''].some((v) => v.toLowerCase().includes(t))
    })

  const pending = rows.filter((r) => r.status === 'sent')
  const fyStart = `${Number(todayKey().slice(0, 4)) - (Number(todayKey().slice(5, 7)) < 4 ? 1 : 0)}-04-01`
  const fy = { from: fyStart, to: todayKey() }
  const wonFy = rows.filter((r) => r.quotation.acceptedAt && inRange(r.quotation.acceptedAt, fy))
  const decidedFy = rows.filter((r) => (r.quotation.acceptedAt && inRange(r.quotation.acceptedAt, fy)) || (r.quotation.declinedAt && inRange(r.quotation.declinedAt, fy)))
  const expiringSoon = pending.filter((r) => diffDays(r.quotation.validUntil, todayKey()) <= 7).length

  const columns: Column<QuotationRow>[] = [
    { id: 'number', header: 'Quotation', sort: (r) => r.quotation.number, cell: (r) => <div className="leading-tight whitespace-nowrap"><p className="font-semibold tabular-nums">{r.quotation.number}</p><p className="mt-0.5 text-xs text-muted-foreground">{formatDate(r.quotation.date)}{r.quotation.revision > 1 ? ` · Rev ${String(r.quotation.revision).padStart(2, '0')}` : ''}</p></div> },
    { id: 'client', header: 'Client & subject', sort: (r) => r.client?.company ?? '', cell: (r) => <div className="max-w-[22rem] min-w-0 leading-tight"><p className="truncate font-semibold">{r.client?.company ?? '—'}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{r.quotation.subject}</p></div> },
    { id: 'valid', header: 'Valid until', hideBelow: 'lg', sort: (r) => r.quotation.validUntil, cell: (r) => (r.status === 'sent' || r.status === 'draft' ? <DueText date={r.quotation.validUntil} /> : <span className="text-muted-foreground tabular-nums">{formatDate(r.quotation.validUntil)}</span>) },
    { id: 'by', header: 'Prepared by', hideBelow: 'xl', cell: (r) => <MemberChip member={members.get(r.quotation.preparedBy)} /> },
    { id: 'amount', header: 'Amount', align: 'right', sort: (r) => r.totals.grandTotal, cell: (r) => <Money value={r.totals.grandTotal} className="font-semibold" /> },
    { id: 'status', header: 'Status', sort: (r) => r.status, cell: (r) => <StatusBadge meta={quotationStatusMeta[r.status]} size="sm" /> },
  ]

  return (
    <>
      <PageHeader
        title="Quotations"
        description="Prepare, send and track commercial offers. Expired status is worked out from the validity date."
        actions={
          <>
            <Button variant="outline" onClick={() => downloadCsv(`quotations-${todayKey()}.csv`, ['Number', 'Date', 'Client', 'Subject', 'Valid until', 'Status', 'Amount'], filtered.map((r) => [r.quotation.number, r.quotation.date, r.client?.company ?? '', r.quotation.subject, r.quotation.validUntil, quotationStatusMeta[r.status].label, r.totals.grandTotal]))}>
              <Download /> <span className="hidden sm:inline">Export</span>
            </Button>
            <Button onClick={() => navigate('/admin/quotations/new')}>
              <Plus /> New quotation
            </Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Awaiting decision" value={formatINRCompact(sum(pending, (r) => r.totals.grandTotal))} sub={`${pending.length} quotations`} hint="Total value of sent quotations still within their validity date." />
        <KpiCard label="Won this FY" value={formatINRCompact(sum(wonFy, (r) => r.totals.grandTotal))} sub={`${wonFy.length} accepted`} hint="Value of quotations accepted since 1 April (Indian financial year)." />
        <KpiCard label="Win rate this FY" value={decidedFy.length ? formatPercent((wonFy.length / decidedFy.length) * 100, 0) : '—'} sub={`${decidedFy.length} decisions`} hint="Accepted ÷ (accepted + declined) for decisions made this financial year." />
        <KpiCard label="Expiring within 7 days" value={expiringSoon} sub="follow up now" hint="Sent quotations whose validity ends in the next seven days." />
      </div>
      <Card>
        <StatusTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'all', label: 'All', count: rows.length },
            { value: 'draft', label: 'Drafts', count: count('draft') },
            { value: 'sent', label: 'Sent', count: count('sent') },
            { value: 'accepted', label: 'Accepted', count: count('accepted') },
            { value: 'invoiced', label: 'Invoiced', count: count('invoiced') },
            { value: 'expired', label: 'Expired', count: count('expired') },
            { value: 'declined', label: 'Declined', count: count('declined') },
          ]}
        />
        <Toolbar className="border-t">
          <SearchField value={q} onChange={setQ} placeholder="Search number, client or subject…" className="sm:w-96" />
          <p className="text-[13px] text-muted-foreground sm:ml-auto">
            {filtered.length} quotations · <Money value={sum(filtered, (r) => r.totals.grandTotal)} compact />
          </p>
        </Toolbar>
        <DataTable
          caption="Quotations"
          rows={filtered}
          columns={columns}
          rowKey={(r) => r.quotation.id}
          onRowClick={(r) => navigate(`/admin/quotations/${r.quotation.id}`)}
          initialSort={{ id: 'number', dir: 'desc' }}
          empty={{ icon: <FileText />, title: 'No quotations here', description: tab === 'all' ? 'Create your first quotation to get started.' : 'Nothing in this status right now.', action: <Button size="sm" onClick={() => navigate('/admin/quotations/new')}><Plus /> New quotation</Button> }}
          mobileCard={(r) => (
            <div className="grid gap-1.5">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 truncate text-[14px] font-semibold">{r.client?.company}</p>
                <Money value={r.totals.grandTotal} compact className="shrink-0 font-semibold" />
              </div>
              <p className="truncate text-xs text-muted-foreground">{r.quotation.subject}</p>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground tabular-nums">{r.quotation.number}</span>
                <StatusBadge meta={quotationStatusMeta[r.status]} size="sm" />
              </div>
            </div>
          )}
        />
      </Card>
    </>
  )
}
