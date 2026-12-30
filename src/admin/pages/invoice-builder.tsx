import * as React from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Download, Eye, Lock, Save, Send, Trash2 } from 'lucide-react'
import type { Invoice } from '@/data/types'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Card, CardContent, CardHeader } from '@/components/ui/surface'
import { addDaysKey, diffDays } from '@/lib/dates'
import { computeTotals, invoicePaid, invoiceStatus, isInterstate } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { invoiceStatusMeta } from '@/lib/status'
import { useBusiness } from '@/store/business-store'
import { useContent } from '@/store/content-store'
import { PageHeader } from '../components/bits'
import { stateName } from '../components/client-form'
import { CommercialDocument, ScaledDocument, usePrint } from '../components/document'
import { useUnsavedGuard } from '../components/doc-actions'
import { ChargesEditor, LineItemsEditor, TermsEditor, TotalsSummary } from '../components/line-items'
import { useCurrentUser } from '../lib/session'
import AdminNotFound from './admin-not-found'

function validate(inv: Invoice) {
  const errors: Record<string, string> = {}
  if (!inv.clientId) errors.client = 'Select the client to bill'
  if (inv.dueDate < inv.issueDate) errors.dueDate = 'Due date must be on or after the invoice date'
  if (inv.items.length === 0) errors.items = 'Add at least one line item'
  inv.items.forEach((it, i) => {
    if (!it.description.trim()) errors[it.id] = `Item ${i + 1}: add a description`
    else if (it.qty <= 0) errors[it.id] = `Item ${i + 1}: quantity must be more than 0`
    else if (it.rate <= 0) errors[it.id] = `Item ${i + 1}: enter a rate`
  })
  return errors
}

export default function InvoiceBuilderPage() {
  const { id = 'new' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const stored = useBusiness((s) => s.invoices.find((i) => i.id === id))
  const clients = useBusiness((s) => s.clients)
  const quotations = useBusiness((s) => s.quotations)
  const projects = useBusiness((s) => s.projects)
  const payments = useBusiness((s) => s.payments)
  const newInvoice = useBusiness((s) => s.newInvoice)
  const saveInvoice = useBusiness((s) => s.saveInvoice)
  const markSent = useBusiness((s) => s.markInvoiceSent)
  const remove = useBusiness((s) => s.deleteInvoice)
  const company = useContent((s) => s.company)
  const user = useCurrentUser()
  const { print, portal } = usePrint()
  const [draft, setDraft] = React.useState<Invoice | null>(() => stored ?? (id === 'new' ? newInvoice({ clientId: params.get('client') ?? '' }) : null))
  const [dirty, setDirty] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const guard = useUnsavedGuard(dirty)
  useAdminTitle(stored ? `Edit ${stored.number}` : 'New invoice')

  React.useEffect(() => {
    if (stored && !dirty) setDraft(stored)
  }, [stored, dirty])

  if (!draft) return <AdminNotFound />

  const isNew = !stored
  const client = clients.find((c) => c.id === draft.clientId)
  const totals = computeTotals(draft, isInterstate(client))
  const status = invoiceStatus(draft, totals.grandTotal, invoicePaid(draft.id, payments))
  const locked = draft.status === 'sent'
  const clientQuotes = quotations.filter((q) => q.clientId === draft.clientId && q.status === 'accepted')
  const clientProjects = projects.filter((p) => p.clientId === draft.clientId)

  const patch = (p: Partial<Invoice>) => {
    setDraft((d) => (d ? { ...d, ...p } : d))
    setDirty(true)
    if (Object.keys(errors).length) setErrors({})
  }

  const persist = (quiet = false) => {
    const errs = validate(draft)
    setErrors(errs)
    if (Object.keys(errs).length) {
      toast.error('Please fix the highlighted fields', { description: Object.values(errs)[0] })
      return null
    }
    saveInvoice(draft, user.id)
    setDirty(false)
    guard.release()
    if (!quiet) toast.success('Invoice saved as draft')
    if (isNew) navigate(`/admin/invoices/${draft.id}/edit`, { replace: true })
    return draft
  }

  const doc = (
    <CommercialDocument
      doc={draft}
      client={client}
      company={company}
      meta={{
        kind: 'invoice',
        number: draft.number,
        date: draft.issueDate,
        secondDate: { label: 'Due date', value: draft.dueDate },
        references: [...(draft.poNumber ? [{ label: 'Client PO', value: draft.poNumber }] : []), ...(draft.quotationId ? [{ label: 'Quotation', value: quotations.find((q) => q.id === draft.quotationId)?.number ?? '' }] : [])],
        terms: draft.terms,
        notes: draft.notes,
        status: draft.status === 'draft' ? 'Draft' : undefined,
      }}
    />
  )

  const editor = (
    <div className="grid gap-4">
      {locked && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/60 px-4 py-3 text-[13px]">
          <Lock className="size-4 shrink-0 text-muted-foreground" />
          <p className="min-w-0 flex-1 text-muted-foreground">Issued invoices can’t be edited, to keep your GST records consistent. Raise a credit note in your accounting software for corrections.</p>
          <Button size="sm" variant="outline" onClick={() => navigate(`/admin/invoices/${draft.id}`)}>
            Open invoice
          </Button>
        </div>
      )}
      <Card>
        <CardHeader title="Billing details" />
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Client" required error={errors.client} className="sm:col-span-2">
            <NativeSelect value={draft.clientId} disabled={locked} onChange={(e) => patch({ clientId: e.target.value, quotationId: undefined, projectId: undefined })}>
              <option value="">Select a client…</option>
              {[...clients]
                .sort((a, b) => a.company.localeCompare(b.company))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company} — {c.billing.city}
                  </option>
                ))}
            </NativeSelect>
          </Field>
          {client && (
            <div className="grid gap-1 rounded-md bg-muted/60 px-3 py-2.5 text-[13px] sm:col-span-2">
              <p className="text-muted-foreground">
                {client.billing.line1}, {client.billing.city}, {stateName(client.billing.stateCode)} · GSTIN {client.gstin || 'not provided'}
              </p>
              <p>
                <Badge tone={isInterstate(client) ? 'info' : 'neutral'} size="sm">
                  {isInterstate(client) ? 'Inter-state · IGST' : 'Intra-state · CGST + SGST'}
                </Badge>
              </p>
            </div>
          )}
          <Field label="Invoice number" hint="Sequential per financial year.">
            <Input value={draft.number} readOnly className="tabular-nums" />
          </Field>
          <Field label="Client PO number" optional>
            <Input value={draft.poNumber} readOnly={locked} onChange={(e) => patch({ poNumber: e.target.value })} placeholder="e.g. PO/2026/0412" />
          </Field>
          <Field label="Invoice date" required>
            <Input type="date" value={draft.issueDate} readOnly={locked} onChange={(e) => e.target.value && patch({ issueDate: e.target.value, dueDate: addDaysKey(e.target.value, Math.max(0, diffDays(draft.dueDate, draft.issueDate))) })} />
          </Field>
          <Field label="Due date" required error={errors.dueDate} hint={!errors.dueDate ? `Payment terms: ${diffDays(draft.dueDate, draft.issueDate)} days` : undefined}>
            <Input type="date" value={draft.dueDate} readOnly={locked} onChange={(e) => e.target.value && patch({ dueDate: e.target.value })} />
          </Field>
          <Field label="Against quotation" optional>
            <NativeSelect value={draft.quotationId ?? ''} disabled={locked} onChange={(e) => patch({ quotationId: e.target.value || undefined })}>
              <option value="">None</option>
              {clientQuotes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.number} — {q.subject}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Project" optional>
            <NativeSelect value={draft.projectId ?? ''} disabled={locked} onChange={(e) => patch({ projectId: e.target.value || undefined })}>
              <option value="">None</option>
              {clientProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </CardContent>
      </Card>
      <Card>
        <CardHeader title="Line items" />
        <CardContent>
          {errors.items && <p className="mb-3 text-[13px] font-medium text-danger">{errors.items}</p>}
          <LineItemsEditor doc={draft} onChange={patch} readOnly={locked} errors={errors} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader title="Charges & totals" />
        <CardContent className="grid gap-6 lg:grid-cols-2">
          <ChargesEditor doc={draft} onChange={patch} readOnly={locked} />
          <TotalsSummary totals={totals} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader title="Terms & notes" />
        <CardContent className="grid gap-4">
          <TermsEditor terms={draft.terms} onChange={(terms) => patch({ terms })} readOnly={locked} />
          <Field label="Notes" optional>
            <Textarea rows={2} value={draft.notes} readOnly={locked} onChange={(e) => patch({ notes: e.target.value })} className="text-[13px]" />
          </Field>
        </CardContent>
      </Card>
    </div>
  )

  const preview = (
    <div className="rounded-lg border border-border bg-muted/70 p-3 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[13px] font-semibold">Live preview</p>
        <p className="text-xs text-muted-foreground">A4 tax invoice</p>
      </div>
      <ScaledDocument>{doc}</ScaledDocument>
    </div>
  )

  return (
    <>
      <PageHeader
        back={{ to: stored ? `/admin/invoices/${draft.id}` : '/admin/invoices', label: stored ? draft.number : 'Invoices' }}
        title={isNew ? 'New invoice' : `Edit ${draft.number}`}
        meta={
          <>
            <StatusBadge meta={invoiceStatusMeta[status]} />
            {dirty && (
              <Badge tone="warning" size="sm" dot>
                Unsaved changes
              </Badge>
            )}
            {draft.quotationId && (
              <Link to={`/admin/quotations/${draft.quotationId}`} className="text-[13px] font-semibold text-primary hover:underline">
                From {quotations.find((q) => q.id === draft.quotationId)?.number}
              </Link>
            )}
          </>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setPreviewOpen(true)}>
              <Eye /> Preview
            </Button>
            <Button variant="outline" onClick={() => print(doc, draft.number)}>
              <Download /> Download PDF
            </Button>
            {!locked && (
              <>
                <Button variant="secondary" onClick={() => persist()}>
                  <Save /> Save draft
                </Button>
                <Button
                  onClick={() => {
                    const saved = persist(true)
                    if (!saved) return
                    markSent(saved.id, user.id)
                    toast.success(`Invoice ${saved.number} issued`, { description: 'It now counts towards outstanding payments.' })
                    navigate(`/admin/invoices/${saved.id}`, { replace: true })
                  }}
                >
                  <Send /> Issue invoice
                </Button>
              </>
            )}
            {!isNew && !locked && (
              <Button variant="ghost" size="icon" onClick={() => setDeleteOpen(true)} aria-label="Delete draft">
                <Trash2 />
              </Button>
            )}
          </>
        }
      />
      <div className="hidden gap-4 xl:grid xl:grid-cols-12">
        <div className="xl:col-span-7">{editor}</div>
        <div className="xl:col-span-5">
          <div className="sticky top-20">{preview}</div>
        </div>
      </div>
      <Tabs defaultValue="edit" className="xl:hidden">
        <TabsList className="mb-4">
          <TabsTrigger value="edit">Edit</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>
        <TabsContent value="edit">{editor}</TabsContent>
        <TabsContent value="preview">{preview}</TabsContent>
      </Tabs>
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent size="full" className="bg-muted">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-popover px-5 py-3 pr-14">
            <DialogTitle className="text-base">{draft.number}</DialogTitle>
            <Button size="sm" variant="outline" onClick={() => print(doc, draft.number)}>
              <Download /> Download PDF
            </Button>
          </div>
          <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-8">
            <div className="mx-auto max-w-[794px]">
              <ScaledDocument>{doc}</ScaledDocument>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this draft invoice?"
        description={`${draft.number} will be removed. If it came from a quotation, that quotation can be converted again.`}
        confirmLabel="Delete draft"
        onConfirm={() => {
          guard.release()
          remove(draft.id)
          toast.success('Draft invoice deleted')
          navigate('/admin/invoices')
        }}
      />
      {guard.dialog}
      {portal}
    </>
  )
}
