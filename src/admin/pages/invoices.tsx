import * as React from 'react'
import { useNavigate } from 'react-router'
import { Download, IndianRupee, Plus, ReceiptText } from 'lucide-react'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/surface'
import { formatDate, inRange, todayKey } from '@/lib/dates'
import { buildInvoiceRows, type InvoiceDisplayStatus, type InvoiceRow } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { invoiceStatusMeta } from '@/lib/status'
import { cn, formatINRCompact, sum } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { DueText, KpiCard, Money, PageHeader } from '../components/bits'
import { DataTable, type Column } from '../components/data-table'
import { downloadCsv, SearchField, StatusTabs, Toolbar } from '../components/filters'
import { RecordPaymentDialog } from '../components/payment-dialog'

type Tab = 'all' | InvoiceDisplayStatus

export default function InvoicesPage() {
  useAdminTitle('Invoices')
  const navigate = useNavigate()
  const invoices = useBusiness((s) => s.invoices)
  const clients = useBusiness((s) => s.clients)
  const payments = useBusiness((s) => s.payments)
  const [tab, setTab] = React.useState<Tab>('all')
  const [q, setQ] = React.useState('')
  const [payOpen, setPayOpen] = React.useState(false)
  const rows = React.useMemo(() => buildInvoiceRows(invoices, clients, payments), [invoices, clients, payments])
  const count = (s: InvoiceDisplayStatus) => rows.filter((r) => r.status === s).length
  const filtered = rows
    .filter((r) => tab === 'all' || r.status === tab)
    .filter((r) => {
      const t = q.trim().toLowerCase()
      return !t || [r.invoice.number, r.client?.company ?? '', r.invoice.poNumber].some((v) => v.toLowerCase().includes(t))
    })

  const today = todayKey()
  const fyStart = `${Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0)}-04-01`
  const issued = rows.filter((r) => r.invoice.status !== 'draft')
  const fyRows = issued.filter((r) => inRange(r.invoice.issueDate, { from: fyStart, to: today }))
  const outstanding = sum(issued, (r) => r.balance)
  const overdue = rows.filter((r) => r.status === 'overdue')

  const columns: Column<InvoiceRow>[] = [
    { id: 'number', header: 'Invoice', sort: (r) => r.invoice.number, cell: (r) => <div className="leading-tight whitespace-nowrap"><p className="font-semibold tabular-nums">{r.invoice.number}</p><p className="mt-0.5 text-xs text-muted-foreground">{formatDate(r.invoice.issueDate)}</p></div> },
    { id: 'client', header: 'Client', sort: (r) => r.client?.company ?? '', cell: (r) => <div className="max-w-[18rem] min-w-0 leading-tight"><p className="truncate font-semibold">{r.client?.company}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">PO {r.invoice.poNumber || '—'}</p></div> },
    { id: 'due', header: 'Due', sort: (r) => r.invoice.dueDate, cell: (r) => (r.invoice.status === 'draft' ? <span className="text-subtle-foreground">Not issued</span> : <DueText date={r.invoice.dueDate} done={r.status === 'paid'} />) },
    { id: 'total', header: 'Total', align: 'right', hideBelow: 'lg', sort: (r) => r.totals.grandTotal, cell: (r) => <Money value={r.totals.grandTotal} /> },
    { id: 'paid', header: 'Received', align: 'right', hideBelow: 'xl', sort: (r) => r.paid, cell: (r) => <Money value={r.paid} muted={!r.paid} /> },
    { id: 'balance', header: 'Balance', align: 'right', sort: (r) => r.balance, cell: (r) => <Money value={r.balance} className={cn('font-semibold', r.status === 'overdue' && 'text-danger')} muted={!r.balance} /> },
    { id: 'status', header: 'Status', sort: (r) => r.status, cell: (r) => <StatusBadge meta={invoiceStatusMeta[r.status]} size="sm" /> },
  ]

  return (
    <>
      <PageHeader
        title="Invoices"
        description="GST invoices with partial payments. Paid, partially paid and overdue are worked out from payments and due dates."
        actions={
          <>
            <Button variant="outline" onClick={() => downloadCsv(`invoices-${today}.csv`, ['Number', 'Issue date', 'Due date', 'Client', 'PO', 'Taxable', 'Tax', 'Total', 'Received', 'Balance', 'Status'], filtered.map((r) => [r.invoice.number, r.invoice.issueDate, r.invoice.dueDate, r.client?.company ?? '', r.invoice.poNumber, r.totals.taxable, r.totals.tax, r.totals.grandTotal, r.paid, r.balance, invoiceStatusMeta[r.status].label]))}>
              <Download /> <span className="hidden sm:inline">Export</span>
            </Button>
            <Button variant="outline" onClick={() => setPayOpen(true)}>
              <IndianRupee /> Record payment
            </Button>
            <Button onClick={() => navigate('/admin/invoices/new/edit')}>
              <Plus /> New invoice
            </Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Invoiced this FY" value={formatINRCompact(sum(fyRows, (r) => r.totals.grandTotal))} sub={`${fyRows.length} invoices`} hint="Issued invoices dated on or after 1 April, including GST." />
        <KpiCard label="Received this FY" value={formatINRCompact(sum(payments.filter((p) => inRange(p.date, { from: fyStart, to: today })), (p) => p.amount))} sub="all payment modes" hint="Payments recorded this financial year." />
        <KpiCard label="Outstanding" value={formatINRCompact(outstanding)} sub={`${issued.filter((r) => r.balance > 0).length} invoices`} hint="Unpaid balance across all issued invoices." />
        <KpiCard label="Overdue" value={formatINRCompact(sum(overdue, (r) => r.balance))} sub={<span className={overdue.length ? 'font-semibold text-danger' : ''}>{overdue.length} invoices</span>} hint="Balance on invoices whose due date has passed." />
      </div>
      <Card>
        <StatusTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'all', label: 'All', count: rows.length },
            { value: 'draft', label: 'Draft', count: count('draft') },
            { value: 'sent', label: 'Sent', count: count('sent') },
            { value: 'partial', label: 'Partially Paid', count: count('partial') },
            { value: 'overdue', label: 'Overdue', count: count('overdue') },
            { value: 'paid', label: 'Paid', count: count('paid') },
          ]}
        />
        <Toolbar className="border-t">
          <SearchField value={q} onChange={setQ} placeholder="Search invoice, client or PO…" className="sm:w-96" />
          <p className="text-[13px] text-muted-foreground sm:ml-auto">
            Balance shown <Money value={sum(filtered, (r) => r.balance)} compact className="font-semibold text-foreground" />
          </p>
        </Toolbar>
        <DataTable
          caption="Invoices"
          rows={filtered}
          columns={columns}
          rowKey={(r) => r.invoice.id}
          onRowClick={(r) => navigate(r.invoice.status === 'draft' ? `/admin/invoices/${r.invoice.id}/edit` : `/admin/invoices/${r.invoice.id}`)}
          initialSort={{ id: 'number', dir: 'desc' }}
          empty={{ icon: <ReceiptText />, title: 'No invoices here', description: 'Convert an accepted quotation or create an invoice from scratch.', action: <Button size="sm" onClick={() => navigate('/admin/invoices/new/edit')}><Plus /> New invoice</Button> }}
          mobileCard={(r) => (
            <div className="grid gap-1.5">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 truncate text-[14px] font-semibold">{r.client?.company}</p>
                <Money value={r.balance || r.totals.grandTotal} compact className="shrink-0 font-semibold" />
              </div>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-muted-foreground tabular-nums">{r.invoice.number}</span>
                <StatusBadge meta={invoiceStatusMeta[r.status]} size="sm" />
              </div>
            </div>
          )}
        />
      </Card>
      <RecordPaymentDialog open={payOpen} onOpenChange={setPayOpen} />
    </>
  )
}
