import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Building2, Download, FileText, FolderKanban, IndianRupee, Pencil, Send, Trash2 } from 'lucide-react'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Progress } from '@/components/ui/controls'
import { Card, CardContent, CardHeader, EmptyState } from '@/components/ui/surface'
import { diffDays, formatDate, todayKey } from '@/lib/dates'
import { buildInvoiceRows } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { invoiceStatusMeta } from '@/lib/status'
import { formatINR } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useContent } from '@/store/content-store'
import { DueText, MemberChip, PageHeader, StatLine } from '../components/bits'
import { CommercialDocument, ScaledDocument, usePrint } from '../components/document'
import { SendDocumentDialog } from '../components/doc-actions'
import { RecordPaymentDialog } from '../components/payment-dialog'
import { useCurrentUser, useTeamLookup } from '../lib/session'
import AdminNotFound from './admin-not-found'

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const invoices = useBusiness((s) => s.invoices)
  const clients = useBusiness((s) => s.clients)
  const payments = useBusiness((s) => s.payments)
  const quotations = useBusiness((s) => s.quotations)
  const projects = useBusiness((s) => s.projects)
  const markSent = useBusiness((s) => s.markInvoiceSent)
  const deletePayment = useBusiness((s) => s.deletePayment)
  const company = useContent((s) => s.company)
  const user = useCurrentUser()
  const members = useTeamLookup()
  const { print, portal } = usePrint()
  const [payOpen, setPayOpen] = React.useState(false)
  const [sendOpen, setSendOpen] = React.useState(false)
  const [removeId, setRemoveId] = React.useState<string | null>(null)
  const row = React.useMemo(() => buildInvoiceRows(invoices, clients, payments).find((r) => r.invoice.id === id), [invoices, clients, payments, id])
  useAdminTitle(row ? row.invoice.number : 'Invoice')
  if (!row) return <AdminNotFound />

  const { invoice, client, totals, paid, balance, status } = row
  const history = payments.filter((p) => p.invoiceId === invoice.id).sort((a, b) => b.date.localeCompare(a.date))
  const quotation = quotations.find((q) => q.id === invoice.quotationId)
  const project = projects.find((p) => p.id === invoice.projectId)
  const overdueDays = status === 'overdue' ? diffDays(todayKey(), invoice.dueDate) : 0
  const pct = totals.grandTotal ? (paid / totals.grandTotal) * 100 : 0

  const doc = (
    <CommercialDocument
      doc={invoice}
      client={client}
      company={company}
      meta={{
        kind: 'invoice',
        number: invoice.number,
        date: invoice.issueDate,
        secondDate: { label: 'Due date', value: invoice.dueDate },
        references: [...(invoice.poNumber ? [{ label: 'Client PO', value: invoice.poNumber }] : []), ...(quotation ? [{ label: 'Quotation', value: quotation.number }] : [])],
        terms: invoice.terms,
        notes: invoice.notes,
        paid,
        status: invoice.status === 'draft' ? 'Draft' : status === 'paid' ? 'Paid' : undefined,
      }}
    />
  )

  return (
    <>
      <PageHeader
        back={{ to: '/admin/invoices', label: 'Invoices' }}
        title={invoice.number}
        meta={
          <>
            <StatusBadge meta={invoiceStatusMeta[status]} />
            {client && (
              <Link to={`/admin/clients/${client.id}`} className="text-[13px] font-semibold hover:underline">
                {client.company}
              </Link>
            )}
            <span className="text-[13px] text-muted-foreground">Issued {formatDate(invoice.issueDate)}</span>
          </>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => print(doc, invoice.number)}>
              <Download /> Download PDF
            </Button>
            {invoice.status === 'draft' ? (
              <>
                <Button variant="outline" onClick={() => navigate(`/admin/invoices/${invoice.id}/edit`)}>
                  <Pencil /> Edit draft
                </Button>
                <Button
                  onClick={() => {
                    markSent(invoice.id, user.id)
                    toast.success(`Invoice ${invoice.number} issued`)
                  }}
                >
                  <Send /> Issue invoice
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => setSendOpen(true)}>
                  <Send /> Send
                </Button>
                {balance > 0 && (
                  <Button onClick={() => setPayOpen(true)}>
                    <IndianRupee /> Record payment
                  </Button>
                )}
              </>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <div className="rounded-lg border border-border bg-muted/70 p-3 sm:p-6">
            <div className="mx-auto max-w-[794px]">
              <ScaledDocument>{doc}</ScaledDocument>
            </div>
          </div>
        </div>
        <div className="grid content-start gap-4 lg:col-span-4">
          <Card>
            <CardHeader title="Payment summary" />
            <CardContent className="grid gap-4">
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-display text-[28px] leading-none font-semibold tabular-nums">{formatINR(balance)}</p>
                  <p className="text-xs text-muted-foreground">balance due</p>
                </div>
                <Progress value={pct} className="mt-3 h-2" label="Paid share of invoice" indicatorClassName={status === 'paid' ? 'bg-success' : status === 'overdue' ? 'bg-danger' : undefined} />
                <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                  {formatINR(paid)} received of {formatINR(totals.grandTotal)} ({pct.toFixed(0)}%)
                </p>
              </div>
              <dl className="divide-y divide-border border-y border-border">
                <StatLine label="Taxable value" value={formatINR(totals.taxable, { decimals: true })} />
                <StatLine label={totals.interstate ? 'IGST' : 'CGST + SGST'} value={formatINR(totals.tax, { decimals: true })} />
                <StatLine label="Invoice total" value={formatINR(totals.grandTotal)} />
                <StatLine label="Due date" value={invoice.status === 'draft' ? formatDate(invoice.dueDate) : <DueText date={invoice.dueDate} done={status === 'paid'} />} />
              </dl>
              {status === 'overdue' && <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">Overdue by {overdueDays} {overdueDays === 1 ? 'day' : 'days'}. Consider a payment reminder.</p>}
              {invoice.status === 'draft' && <p className="rounded-md bg-muted px-3 py-2 text-[13px] text-muted-foreground">Drafts don’t count towards outstanding amounts until issued.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Payment history" description={history.length ? `${history.length} payment(s)` : undefined} action={balance > 0 && invoice.status !== 'draft' ? <Button size="sm" variant="outline" onClick={() => setPayOpen(true)}>Record</Button> : undefined} />
            {history.length === 0 ? (
              <EmptyState icon={<IndianRupee />} title="No payments yet" description={invoice.status === 'draft' ? 'Issue the invoice to start tracking payments.' : 'Record advances and part payments as they arrive.'} className="py-8" />
            ) : (
              <ul className="divide-y divide-border border-t border-border">
                {history.map((p) => (
                  <li key={p.id} className="flex items-start gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold tabular-nums">{formatINR(p.amount)}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(p.date)} · {p.mode} · <span className="tabular-nums">{p.reference || '—'}</span>
                      </p>
                      {p.note && <p className="mt-0.5 text-xs text-muted-foreground">{p.note}</p>}
                    </div>
                    <MemberChip member={members.get(p.recordedBy)} showName={false} />
                    <Button variant="subtle" size="icon-xs" aria-label="Delete payment" onClick={() => setRemoveId(p.id)} className="hover:text-danger">
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Linked records" />
            <CardContent className="grid gap-2 text-[13px]">
              {client && (
                <Link to={`/admin/clients/${client.id}`} className="flex items-center gap-2.5 rounded-md border border-border px-3 py-2.5 hover:bg-hover">
                  <Building2 className="size-4 text-muted-foreground" /> <span className="min-w-0 flex-1 truncate font-semibold">{client.company}</span>
                </Link>
              )}
              {quotation && (
                <Link to={`/admin/quotations/${quotation.id}`} className="flex items-center gap-2.5 rounded-md border border-border px-3 py-2.5 hover:bg-hover">
                  <FileText className="size-4 text-muted-foreground" /> <span className="min-w-0 flex-1 truncate font-semibold tabular-nums">{quotation.number}</span>
                </Link>
              )}
              {project && (
                <Link to={`/admin/projects/${project.id}`} className="flex items-center gap-2.5 rounded-md border border-border px-3 py-2.5 hover:bg-hover">
                  <FolderKanban className="size-4 text-muted-foreground" /> <span className="min-w-0 flex-1 truncate font-semibold">{project.name}</span>
                </Link>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <RecordPaymentDialog open={payOpen} onOpenChange={setPayOpen} invoiceId={invoice.id} />
      <SendDocumentDialog open={sendOpen} onOpenChange={setSendOpen} kind="invoice" number={invoice.number} defaultTo={client?.email ?? ''} subject={`Invoice ${invoice.number} from Quality Fabrications`} onConfirm={() => toast.success('Invoice marked as sent', { description: 'Email delivery is not connected in this prototype.' })} />
      <ConfirmDialog
        open={!!removeId}
        onOpenChange={(o) => !o && setRemoveId(null)}
        title="Delete this payment?"
        description="The invoice balance and status will be recalculated."
        confirmLabel="Delete payment"
        onConfirm={() => {
          if (removeId) deletePayment(removeId)
          setRemoveId(null)
          toast.success('Payment deleted')
        }}
      />
      {portal}
    </>
  )
}
