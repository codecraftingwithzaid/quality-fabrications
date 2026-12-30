import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { FileText, FolderKanban, FolderOpen, Inbox, Mail, Pencil, Phone, ReceiptText, StickyNote, Wallet } from 'lucide-react'
import { PROJECT_STAGES } from '@/data/types'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Textarea } from '@/components/ui/input'
import { Avatar, Card, CardContent, CardHeader, EmptyState } from '@/components/ui/surface'
import { formatDate, relativeTime } from '@/lib/dates'
import { buildInvoiceRows, buildQuotationRows } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { invoiceStatusMeta, leadStatusMeta, projectHealthMeta, quotationStatusMeta } from '@/lib/status'
import { formatBytes, formatINR, formatINRCompact, sum, telHref } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { DueText, KpiCard, Money, PageHeader, StatLine } from '../components/bits'
import { ClientFormSheet, stateName } from '../components/client-form'
import { useCurrentUser, useTeamLookup } from '../lib/session'
import AdminNotFound from './admin-not-found'

function RowLink({ to, title, sub, right }: { to: string; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <li>
      <Link to={to} className="flex items-center gap-4 px-5 py-3 transition-colors hover:bg-hover/60">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold">{title}</p>
          {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
        </div>
        {right && <div className="flex shrink-0 items-center gap-3">{right}</div>}
      </Link>
    </li>
  )
}

export default function ClientDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const client = useBusiness((s) => s.clients.find((c) => c.id === id))
  const clients = useBusiness((s) => s.clients)
  const enquiries = useBusiness((s) => s.enquiries)
  const quotations = useBusiness((s) => s.quotations)
  const invoices = useBusiness((s) => s.invoices)
  const payments = useBusiness((s) => s.payments)
  const projects = useBusiness((s) => s.projects)
  const documents = useBusiness((s) => s.documents)
  const updateClient = useBusiness((s) => s.updateClient)
  const addNote = useBusiness((s) => s.addClientNote)
  const user = useCurrentUser()
  const members = useTeamLookup()
  const [editOpen, setEditOpen] = React.useState(false)
  const [note, setNote] = React.useState('')
  useAdminTitle(client?.company ?? 'Client')
  const qRows = React.useMemo(() => buildQuotationRows(quotations.filter((q) => q.clientId === id), clients), [quotations, clients, id])
  const iRows = React.useMemo(() => buildInvoiceRows(invoices.filter((i) => i.clientId === id), clients, payments), [invoices, clients, payments, id])
  if (!client) return <AdminNotFound />

  const myEnquiries = enquiries.filter((e) => e.clientId === client.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const myPayments = payments.filter((p) => p.clientId === client.id).sort((a, b) => b.date.localeCompare(a.date))
  const myProjects = projects.filter((p) => p.clientId === client.id)
  const myDocs = documents.filter((d) => d.clientId === client.id)
  const issued = iRows.filter((r) => r.invoice.status !== 'draft')
  const quoted = sum(qRows, (r) => r.totals.grandTotal)
  const won = sum(qRows.filter((r) => r.status === 'accepted' || r.status === 'invoiced'), (r) => r.totals.grandTotal)

  const tabs = [
    { value: 'enquiries', label: 'Enquiries', icon: Inbox, count: myEnquiries.length },
    { value: 'quotations', label: 'Quotations', icon: FileText, count: qRows.length },
    { value: 'invoices', label: 'Invoices', icon: ReceiptText, count: iRows.length },
    { value: 'payments', label: 'Payments', icon: Wallet, count: myPayments.length },
    { value: 'projects', label: 'Projects', icon: FolderKanban, count: myProjects.length },
    { value: 'documents', label: 'Documents', icon: FolderOpen, count: myDocs.length },
    { value: 'notes', label: 'Notes', icon: StickyNote, count: client.notes.length },
  ]

  return (
    <>
      <PageHeader
        back={{ to: '/admin/clients', label: 'Clients' }}
        title={
          <span className="flex items-center gap-3">
            <Avatar name={client.company} size="lg" className="hidden sm:inline-grid" />
            {client.company}
          </span>
        }
        meta={
          <>
            <Badge tone="neutral" size="sm">
              {client.code}
            </Badge>
            {client.industry && <span className="text-[13px] text-muted-foreground">{client.industry}</span>}
            <span className="text-[13px] text-muted-foreground">· client since {formatDate(client.createdAt)}</span>
          </>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <a href={telHref(client.phone)}>
                <Phone /> Call
              </a>
            </Button>
            {client.email && (
              <Button asChild variant="outline">
                <a href={`mailto:${client.email}`}>
                  <Mail /> Email
                </a>
              </Button>
            )}
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil /> Edit
            </Button>
            <Button variant="outline" onClick={() => navigate(`/admin/invoices/new/edit?client=${client.id}`)}>
              <ReceiptText /> New invoice
            </Button>
            <Button onClick={() => navigate(`/admin/quotations/new?client=${client.id}`)}>
              <FileText /> New quotation
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Quoted" value={formatINRCompact(quoted)} sub={`${qRows.length} quotations`} hint="Total value of all quotations issued to this client." />
        <KpiCard label="Won" value={formatINRCompact(won)} sub={quoted ? `${Math.round((won / quoted) * 100)}% of quoted value` : '—'} hint="Value of accepted (and invoiced) quotations." />
        <KpiCard label="Invoiced" value={formatINRCompact(sum(issued, (r) => r.totals.grandTotal))} sub={`${issued.length} invoices`} hint="Issued invoices including GST." />
        <KpiCard label="Outstanding" value={formatINRCompact(sum(issued, (r) => r.balance))} sub={<span className={iRows.some((r) => r.status === 'overdue') ? 'font-semibold text-danger' : ''}>{iRows.filter((r) => r.status === 'overdue').length} overdue</span>} hint="Unpaid balance on this client's issued invoices." />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid content-start gap-4 lg:col-span-4">
          <Card>
            <CardHeader title="Contact" />
            <CardContent>
              <dl className="divide-y divide-border">
                <StatLine label="Person" value={`${client.contactName}${client.designation ? `, ${client.designation}` : ''}`} />
                <StatLine label="Phone" value={<a href={telHref(client.phone)} className="hover:underline">{client.phone}</a>} />
                <StatLine label="Email" value={client.email ? <a href={`mailto:${client.email}`} className="break-all hover:underline">{client.email}</a> : '—'} />
                <StatLine label="Website" value={client.website || '—'} />
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Company & tax" />
            <CardContent>
              <dl className="divide-y divide-border">
                <StatLine label="GSTIN" value={client.gstin ? <span className="tabular-nums">{client.gstin}</span> : <Badge tone="warning" size="sm">Not provided</Badge>} />
                <StatLine label="PAN" value={<span className="tabular-nums">{client.pan || '—'}</span>} />
                <StatLine label="State / code" value={`${stateName(client.billing.stateCode)} (${client.billing.stateCode})`} />
                <StatLine label="Tax on invoices" value={client.billing.stateCode === '23' ? 'CGST + SGST' : 'IGST'} />
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Addresses" />
            <CardContent className="grid gap-4 text-[13px] sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <p className="eyebrow text-muted-foreground">Billing</p>
                <p className="mt-1.5 leading-relaxed">
                  {[client.billing.line1, client.billing.line2].filter(Boolean).join(', ')}
                  <br />
                  {client.billing.city}, {client.billing.state} {client.billing.pincode}
                </p>
              </div>
              <div>
                <p className="eyebrow text-muted-foreground">Shipping</p>
                <p className="mt-1.5 leading-relaxed">
                  {[client.shipping.line1, client.shipping.line2].filter(Boolean).join(', ')}
                  <br />
                  {client.shipping.city}, {client.shipping.state} {client.shipping.pincode}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-8">
          <Tabs defaultValue="quotations">
            <TabsList className="px-3 sm:px-4">
              {tabs.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  <t.icon /> {t.label}
                  <span className="rounded-full bg-muted px-1.5 text-[11px] leading-5 text-muted-foreground tabular-nums">{t.count}</span>
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="enquiries">
              {myEnquiries.length === 0 ? <EmptyState icon={<Inbox />} title="No enquiries linked" /> : (
                <ul className="divide-y divide-border">
                  {myEnquiries.map((e) => <RowLink key={e.id} to={`/admin/enquiries/${e.id}`} title={`${e.ref} · ${e.service}`} sub={`${e.source} · ${relativeTime(e.createdAt)}`} right={<StatusBadge meta={leadStatusMeta[e.status]} size="sm" />} />)}
                </ul>
              )}
            </TabsContent>
            <TabsContent value="quotations">
              {qRows.length === 0 ? <EmptyState icon={<FileText />} title="No quotations yet" action={<Button size="sm" onClick={() => navigate(`/admin/quotations/new?client=${client.id}`)}>New quotation</Button>} /> : (
                <ul className="divide-y divide-border">
                  {qRows.map((r) => <RowLink key={r.quotation.id} to={`/admin/quotations/${r.quotation.id}`} title={r.quotation.subject} sub={`${r.quotation.number} · ${formatDate(r.quotation.date)}`} right={<><Money value={r.totals.grandTotal} compact className="text-[13px] font-semibold" /><StatusBadge meta={quotationStatusMeta[r.status]} size="sm" /></>} />)}
                </ul>
              )}
            </TabsContent>
            <TabsContent value="invoices">
              {iRows.length === 0 ? <EmptyState icon={<ReceiptText />} title="No invoices yet" /> : (
                <ul className="divide-y divide-border">
                  {iRows.map((r) => <RowLink key={r.invoice.id} to={`/admin/invoices/${r.invoice.id}`} title={r.invoice.number} sub={<>Due <DueText date={r.invoice.dueDate} done={r.status === 'paid'} /> · balance {formatINR(r.balance)}</>} right={<><Money value={r.totals.grandTotal} compact className="text-[13px] font-semibold" /><StatusBadge meta={invoiceStatusMeta[r.status]} size="sm" /></>} />)}
                </ul>
              )}
            </TabsContent>
            <TabsContent value="payments">
              {myPayments.length === 0 ? <EmptyState icon={<Wallet />} title="No payments recorded" /> : (
                <ul className="divide-y divide-border">
                  {myPayments.map((p) => <RowLink key={p.id} to={`/admin/invoices/${p.invoiceId}`} title={formatINR(p.amount)} sub={`${formatDate(p.date)} · ${p.mode} · ${p.reference}`} right={<span className="text-xs text-muted-foreground tabular-nums">{invoices.find((i) => i.id === p.invoiceId)?.number}</span>} />)}
                </ul>
              )}
            </TabsContent>
            <TabsContent value="projects">
              {myProjects.length === 0 ? <EmptyState icon={<FolderKanban />} title="No projects yet" /> : (
                <ul className="divide-y divide-border">
                  {myProjects.map((p) => (
                    <RowLink key={p.id} to={`/admin/projects/${p.id}`} title={p.name} sub={`${p.code} · ${PROJECT_STAGES[p.stage]}`} right={<><span className="hidden w-28 sm:block"><Progress value={(p.stage / 7) * 100} label="Progress" /></span><StatusBadge meta={projectHealthMeta[p.stage >= 7 ? 'completed' : p.health]} size="sm" /></>} />
                  ))}
                </ul>
              )}
            </TabsContent>
            <TabsContent value="documents">
              {myDocs.length === 0 ? <EmptyState icon={<FolderOpen />} title="No documents" description="Drawings, POs and certificates linked to this client appear here." /> : (
                <ul className="divide-y divide-border">
                  {myDocs.map((d) => <RowLink key={d.id} to="/admin/documents" title={d.name} sub={`${d.kind} · ${formatBytes(d.size)} · ${formatDate(d.uploadedAt)}`} right={<span className="text-xs text-muted-foreground">{members.get(d.uploadedBy)?.name.split(' ')[0]}</span>} />)}
                </ul>
              )}
            </TabsContent>
            <TabsContent value="notes" className="p-5">
              <form
                className="grid gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!note.trim()) return
                  addNote(client.id, note.trim(), user.id)
                  setNote('')
                  toast.success('Note added')
                }}
              >
                <label htmlFor="client-note" className="sr-only">
                  Note
                </label>
                <Textarea id="client-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Payment behaviour, site access rules, key contacts…" />
                <div className="flex justify-end">
                  <Button size="sm" type="submit" disabled={!note.trim()}>
                    Add note
                  </Button>
                </div>
              </form>
              <ul className="mt-5 grid gap-4">
                {client.notes.map((n) => (
                  <li key={n.id} className="flex gap-3">
                    <Avatar name={members.get(n.authorId)?.name ?? 'Team'} size="sm" />
                    <div className="min-w-0 flex-1 rounded-md bg-muted/60 px-3 py-2.5">
                      <p className="text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">{members.get(n.authorId)?.name}</span> · {relativeTime(n.createdAt)}
                      </p>
                      <p className="mt-1 text-[13.5px] whitespace-pre-line">{n.body}</p>
                    </div>
                  </li>
                ))}
                {client.notes.length === 0 && <p className="text-[13px] text-muted-foreground">No notes yet.</p>}
              </ul>
            </TabsContent>
          </Tabs>
        </Card>
      </div>

      <ClientFormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        title={`Edit ${client.company}`}
        initial={client}
        onSubmit={(d) => {
          updateClient(client.id, d)
          setEditOpen(false)
          toast.success('Client updated')
        }}
      />
    </>
  )
}
