import * as React from 'react'
import { Link, useNavigate } from 'react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { Download, IndianRupee, Wallet } from 'lucide-react'
import { PAYMENT_MODES, type Payment } from '@/data/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/surface'
import { diffDays, formatDate, inRange, todayKey } from '@/lib/dates'
import { buildInvoiceRows } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { formatINRCompact, sum } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { KpiCard, MemberChip, Money, PageHeader } from '../components/bits'
import { axisProps, BarList, CHART, ChartTooltip } from '../components/charts'
import { DataTable, type Column } from '../components/data-table'
import { DateRangeFilter, downloadCsv, FilterSelect, rangeLabel, SearchField, Toolbar, useRangeState } from '../components/filters'
import { RecordPaymentDialog } from '../components/payment-dialog'
import { makeBuckets } from '../lib/metrics'
import { useTeamLookup } from '../lib/session'

export default function PaymentsPage() {
  useAdminTitle('Payments')
  const navigate = useNavigate()
  const payments = useBusiness((s) => s.payments)
  const invoices = useBusiness((s) => s.invoices)
  const clients = useBusiness((s) => s.clients)
  const members = useTeamLookup()
  const { state, setState, range } = useRangeState('90d')
  const [q, setQ] = React.useState('')
  const [mode, setMode] = React.useState('all')
  const [open, setOpen] = React.useState(false)
  const rows = React.useMemo(() => buildInvoiceRows(invoices, clients, payments), [invoices, clients, payments])
  const inv = (id: string) => invoices.find((i) => i.id === id)
  const clientName = (id: string) => clients.find((c) => c.id === id)?.company ?? '—'

  const inPeriod = payments.filter((p) => inRange(p.date, range))
  const filtered = inPeriod
    .filter((p) => mode === 'all' || p.mode === mode)
    .filter((p) => {
      const t = q.trim().toLowerCase()
      return !t || [clientName(p.clientId), inv(p.invoiceId)?.number ?? '', p.reference].some((v) => v.toLowerCase().includes(t))
    })

  // Average days from invoice date to final payment for invoices settled in the period.
  const settled = rows.filter((r) => r.status === 'paid')
  const daysToPay = settled
    .map((r) => {
      const last = payments.filter((p) => p.invoiceId === r.invoice.id).sort((a, b) => b.date.localeCompare(a.date))[0]
      return last && inRange(last.date, range) ? diffDays(last.date, r.invoice.issueDate) : null
    })
    .filter((d): d is number => d !== null)
  const avgDays = daysToPay.length ? Math.round(sum(daysToPay, (d) => d) / daysToPay.length) : null
  const byMode = PAYMENT_MODES.map((m) => ({ label: m, value: sum(inPeriod.filter((p) => p.mode === m), (p) => p.amount) })).filter((m) => m.value > 0)
  const trend = makeBuckets(range, 14).map((b) => ({ label: b.label, collected: sum(payments.filter((p) => inRange(p.date, { from: b.from, to: b.to })), (p) => p.amount) }))

  const columns: Column<Payment>[] = [
    { id: 'date', header: 'Date', sort: (p) => p.date, cell: (p) => <span className="whitespace-nowrap tabular-nums">{formatDate(p.date)}</span> },
    { id: 'client', header: 'Client', sort: (p) => clientName(p.clientId), cell: (p) => <span className="block max-w-[16rem] truncate font-semibold">{clientName(p.clientId)}</span> },
    { id: 'invoice', header: 'Invoice', cell: (p) => <Link to={`/admin/invoices/${p.invoiceId}`} className="font-medium whitespace-nowrap tabular-nums hover:underline">{inv(p.invoiceId)?.number}</Link> },
    { id: 'mode', header: 'Mode', hideBelow: 'lg', sort: (p) => p.mode, cell: (p) => p.mode },
    { id: 'ref', header: 'Reference', hideBelow: 'xl', cell: (p) => <span className="text-muted-foreground tabular-nums">{p.reference || '—'}</span> },
    { id: 'by', header: 'Recorded by', hideBelow: 'xl', cell: (p) => <MemberChip member={members.get(p.recordedBy)} /> },
    { id: 'amount', header: 'Amount', align: 'right', sort: (p) => p.amount, cell: (p) => <Money value={p.amount} className="font-semibold" /> },
  ]

  return (
    <>
      <PageHeader
        title="Payments"
        description="Every receipt against your invoices, with collection trends."
        actions={
          <>
            <DateRangeFilter value={state} onChange={setState} />
            <Button onClick={() => setOpen(true)}>
              <IndianRupee /> Record payment
            </Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Collected" value={formatINRCompact(sum(inPeriod, (p) => p.amount))} sub={`${inPeriod.length} receipts · ${rangeLabel(state)}`} hint="Total of payments dated within the selected period." accent icon={<Wallet />} />
        <KpiCard label="Outstanding now" value={formatINRCompact(sum(rows, (r) => r.balance))} sub="across issued invoices" hint="Current unpaid balance on all issued invoices. Not affected by the date filter." />
        <KpiCard label="Overdue now" value={formatINRCompact(sum(rows.filter((r) => r.status === 'overdue'), (r) => r.balance))} sub={`${rows.filter((r) => r.status === 'overdue').length} invoices`} hint="Unpaid balance on invoices past their due date." />
        <KpiCard label="Avg. days to collect" value={avgDays === null ? '—' : `${avgDays} days`} sub="invoice date → final payment" hint="Average time from invoice date to the last payment, for invoices fully settled in the period." />
      </div>
      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader title="Collections" description={rangeLabel(state)} />
          <CardContent>
            <div className="h-56" role="img" aria-label="Collections over time">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                  <CartesianGrid stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="label" {...axisProps} minTickGap={16} />
                  <YAxis {...axisProps} tickFormatter={(v) => formatINRCompact(v)} width={64} />
                  <RTooltip content={<ChartTooltip money />} cursor={{ fill: 'var(--hover)' }} />
                  <Bar dataKey="collected" name="Collected" fill={CHART.c1} radius={[3, 3, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        <Card className="xl:col-span-4">
          <CardHeader title="By payment mode" description={rangeLabel(state)} />
          <CardContent>{byMode.length ? <BarList items={byMode} format={(n) => formatINRCompact(n)} color={CHART.c2} /> : <p className="text-[13px] text-muted-foreground">No payments in this period.</p>}</CardContent>
        </Card>
      </div>
      <Card>
        <Toolbar>
          <SearchField value={q} onChange={setQ} placeholder="Search client, invoice or reference…" className="sm:w-80" />
          <FilterSelect label="Mode" value={mode} onChange={setMode} options={PAYMENT_MODES.map((m) => ({ value: m, label: m }))} />
          <Button variant="outline" size="sm" className="h-9 sm:ml-auto" onClick={() => downloadCsv(`payments-${todayKey()}.csv`, ['Date', 'Client', 'Invoice', 'Mode', 'Reference', 'Amount'], filtered.map((p) => [p.date, clientName(p.clientId), inv(p.invoiceId)?.number ?? '', p.mode, p.reference, p.amount]))}>
            <Download /> Export
          </Button>
        </Toolbar>
        <DataTable
          caption="Payments"
          rows={filtered}
          columns={columns}
          rowKey={(p) => p.id}
          onRowClick={(p) => navigate(`/admin/invoices/${p.invoiceId}`)}
          initialSort={{ id: 'date', dir: 'desc' }}
          empty={{ icon: <Wallet />, title: 'No payments in this period', description: 'Widen the date range or record a new payment.' }}
          mobileCard={(p) => (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold">{clientName(p.clientId)}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatDate(p.date)} · {p.mode} · {inv(p.invoiceId)?.number}
                </p>
              </div>
              <Money value={p.amount} className="shrink-0 font-semibold" />
            </div>
          )}
        />
      </Card>
      <RecordPaymentDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
