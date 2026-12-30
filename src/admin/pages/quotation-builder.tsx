import * as React from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Check, Copy, Download, Eye, Lock, MoreHorizontal, ReceiptText, Save, Send, Trash2, UserPlus, X } from 'lucide-react'
import type { Quotation } from '@/data/types'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu'
import { Card, CardContent, CardHeader } from '@/components/ui/surface'
import { addDaysKey, diffDays, formatDate, todayKey } from '@/lib/dates'
import { computeTotals, isInterstate, nextQuotationNumber, quotationStatus } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { quotationStatusMeta } from '@/lib/status'
import { uid } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useContent } from '@/store/content-store'
import { PageHeader } from '../components/bits'
import { ClientFormSheet, stateName } from '../components/client-form'
import { CommercialDocument, ScaledDocument, usePrint } from '../components/document'
import { SendDocumentDialog, useUnsavedGuard } from '../components/doc-actions'
import { ChargesEditor, LineItemsEditor, TermsEditor, TotalsSummary } from '../components/line-items'
import { useCurrentUser } from '../lib/session'
import AdminNotFound from './admin-not-found'

function validate(q: Quotation) {
  const errors: Record<string, string> = {}
  if (!q.clientId) errors.client = 'Select the client this quotation is for'
  if (!q.subject.trim()) errors.subject = 'Add a subject so the client can identify the offer'
  if (q.validUntil < q.date) errors.validUntil = 'Validity must be on or after the quotation date'
  if (q.items.length === 0) errors.items = 'Add at least one line item'
  q.items.forEach((it, i) => {
    if (!it.description.trim()) errors[it.id] = `Item ${i + 1}: add a description`
    else if (it.qty <= 0) errors[it.id] = `Item ${i + 1}: quantity must be more than 0`
    else if (it.rate <= 0) errors[it.id] = `Item ${i + 1}: enter a rate`
  })
  return errors
}

export default function QuotationBuilderPage() {
  const { id = 'new' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const stored = useBusiness((s) => s.quotations.find((q) => q.id === id))
  const allQuotations = useBusiness((s) => s.quotations)
  const clients = useBusiness((s) => s.clients)
  const enquiries = useBusiness((s) => s.enquiries)
  const team = useBusiness((s) => s.team)
  const newQuotation = useBusiness((s) => s.newQuotation)
  const saveQuotation = useBusiness((s) => s.saveQuotation)
  const setStatus = useBusiness((s) => s.setQuotationStatus)
  const convert = useBusiness((s) => s.convertQuotationToInvoice)
  const remove = useBusiness((s) => s.deleteQuotation)
  const addClient = useBusiness((s) => s.addClient)
  const company = useContent((s) => s.company)
  const user = useCurrentUser()
  const { print, portal } = usePrint()

  const [draft, setDraft] = React.useState<Quotation | null>(() => {
    if (stored) return stored
    if (id !== 'new') return null
    const enquiryId = params.get('enquiry') ?? undefined
    const enq = enquiries.find((e) => e.id === enquiryId)
    return newQuotation({ clientId: params.get('client') ?? enq?.clientId ?? '', enquiryId, subject: enq ? `${enq.service} — ${enq.location}` : '', preparedBy: user.id })
  })
  const [dirty, setDirty] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [sendOpen, setSendOpen] = React.useState(false)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [clientOpen, setClientOpen] = React.useState(false)
  const guard = useUnsavedGuard(dirty)
  useAdminTitle(draft ? (stored ? draft.number : 'New quotation') : 'Quotation')

  React.useEffect(() => {
    if (stored && !dirty) setDraft(stored)
  }, [stored, dirty])

  if (!draft) return <AdminNotFound />

  const isNew = !stored
  const client = clients.find((c) => c.id === draft.clientId)
  const totals = computeTotals(draft, isInterstate(client))
  const display = quotationStatus(draft)
  const locked = draft.status === 'accepted' || draft.status === 'declined'
  const clientEnquiries = enquiries.filter((e) => e.clientId === draft.clientId || e.id === draft.enquiryId)

  const patch = (p: Partial<Quotation>) => {
    setDraft((d) => (d ? { ...d, ...p } : d))
    setDirty(true)
    if (Object.keys(errors).length) setErrors({})
  }

  const persist = (opts: { quiet?: boolean } = {}) => {
    const errs = validate(draft)
    setErrors(errs)
    if (Object.keys(errs).length) {
      toast.error('Please fix the highlighted fields', { description: Object.values(errs)[0] })
      return null
    }
    const revised = stored && stored.status === 'sent' && dirty ? { ...draft, revision: draft.revision + 1 } : draft
    saveQuotation(revised, user.id)
    setDraft(revised)
    setDirty(false)
    guard.release()
    if (!opts.quiet) toast.success(revised.revision > (stored?.revision ?? 1) ? `Saved as revision ${String(revised.revision).padStart(2, '0')}` : 'Quotation saved')
    if (isNew) navigate(`/admin/quotations/${revised.id}`, { replace: true })
    return revised
  }

  const doc = (q: Quotation) => (
    <CommercialDocument
      doc={q}
      client={client}
      company={company}
      meta={{
        kind: 'quotation',
        number: q.number,
        date: q.date,
        secondDate: { label: 'Valid until', value: q.validUntil },
        revision: q.revision,
        subject: q.subject,
        preparedBy: team.find((m) => m.id === q.preparedBy)?.name,
        references: [...(q.enquiryId ? [{ label: 'Enquiry ref', value: enquiries.find((e) => e.id === q.enquiryId)?.ref ?? '' }] : [])],
        terms: q.terms,
        notes: q.notes,
        status: q.status === 'draft' ? 'Draft' : undefined,
      }}
    />
  )

  const actions = (
    <>
      <Button variant="outline" onClick={() => setPreviewOpen(true)}>
        <Eye /> Preview
      </Button>
      <Button variant="outline" onClick={() => print(doc(draft), draft.number)}>
        <Download /> Download PDF
      </Button>
      {!locked && (
        <Button variant="secondary" onClick={() => persist()}>
          <Save /> {draft.status === 'draft' ? 'Save draft' : 'Save changes'}
        </Button>
      )}
      {(draft.status === 'draft' || draft.status === 'sent') && (
        <Button
          variant={draft.status === 'sent' ? 'outline' : 'primary'}
          onClick={() => {
            const errs = validate(draft)
            setErrors(errs)
            if (Object.keys(errs).length) return toast.error('Complete the quotation before sending', { description: Object.values(errs)[0] })
            setSendOpen(true)
          }}
        >
          <Send /> {draft.status === 'sent' ? 'Resend' : 'Send quotation'}
        </Button>
      )}
      {draft.status === 'sent' && (
        <Button
          onClick={() => {
            if (dirty && !persist({ quiet: true })) return
            setStatus(draft.id, 'accepted', user.id)
            toast.success('Quotation marked as accepted', { description: 'You can now convert it to an invoice.' })
          }}
        >
          <Check /> Mark accepted
        </Button>
      )}
      {draft.status === 'accepted' && !draft.invoiceId && (
        <Button
          onClick={() => {
            const invId = convert(draft.id, user.id)
            if (invId) {
              toast.success('Draft invoice created from this quotation')
              navigate(`/admin/invoices/${invId}/edit`)
            }
          }}
        >
          <ReceiptText /> Convert to invoice
        </Button>
      )}
      {draft.invoiceId && (
        <Button variant="outline" onClick={() => navigate(`/admin/invoices/${draft.invoiceId}`)}>
          <ReceiptText /> View invoice
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="More actions">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {!isNew && (
            <DropdownMenuItem
              onSelect={() => {
                const today = todayKey()
                const copy: Quotation = { ...draft, id: uid('quo'), number: nextQuotationNumber(allQuotations, company.quotationPrefix), status: 'draft', revision: 1, date: today, validUntil: addDaysKey(today, company.defaultValidityDays), sentAt: undefined, acceptedAt: undefined, declinedAt: undefined, invoiceId: undefined, items: draft.items.map((i) => ({ ...i, id: uid('li') })), createdAt: new Date().toISOString() }
                saveQuotation(copy, user.id)
                toast.success(`Duplicated as ${copy.number}`)
                navigate(`/admin/quotations/${copy.id}`)
              }}
            >
              <Copy /> Duplicate
            </DropdownMenuItem>
          )}
          {draft.status === 'sent' && (
            <DropdownMenuItem
              onSelect={() => {
                setStatus(draft.id, 'declined', user.id)
                toast.message('Quotation marked as declined')
              }}
            >
              <X /> Mark declined
            </DropdownMenuItem>
          )}
          {draft.status === 'draft' && !isNew && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem tone="danger" onSelect={() => setDeleteOpen(true)}>
                <Trash2 /> Delete draft
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )

  const editor = (
    <div className="grid gap-4">
      {locked && (
        <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/60 px-4 py-3 text-[13px]">
          <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p className="text-muted-foreground">
            {draft.status === 'accepted' ? 'Accepted quotations are locked to keep a record of what the client agreed to.' : 'Declined quotations are kept for reference.'} Use <span className="font-semibold text-foreground">Duplicate</span> to start a revised offer.
          </p>
        </div>
      )}
      <Card>
        <CardHeader title="Client & dates" />
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Client" required error={errors.client} className="sm:col-span-2">
            <div className="flex gap-2">
              <NativeSelect value={draft.clientId} disabled={locked} onChange={(e) => patch({ clientId: e.target.value })} className="min-w-0 flex-1" aria-invalid={errors.client ? true : undefined}>
                <option value="">Select a client…</option>
                {[...clients]
                  .sort((a, b) => a.company.localeCompare(b.company))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company} — {c.billing.city}
                    </option>
                  ))}
              </NativeSelect>
              {!locked && (
                <Button type="button" variant="outline" onClick={() => setClientOpen(true)} aria-label="Add new client">
                  <UserPlus /> <span className="hidden sm:inline">New</span>
                </Button>
              )}
            </div>
          </Field>
          {client && (
            <div className="grid gap-1 rounded-md bg-muted/60 px-3 py-2.5 text-[13px] sm:col-span-2">
              <p className="font-semibold">
                {client.contactName}
                {client.designation ? `, ${client.designation}` : ''}
              </p>
              <p className="text-muted-foreground">
                {client.billing.line1}, {client.billing.city}, {stateName(client.billing.stateCode)} · GSTIN {client.gstin || 'not provided'}
              </p>
              <p className="text-xs">
                <Badge tone={isInterstate(client) ? 'info' : 'neutral'} size="sm">
                  {isInterstate(client) ? 'Inter-state · IGST' : 'Intra-state · CGST + SGST'}
                </Badge>
              </p>
            </div>
          )}
          <Field label="Subject" required error={errors.subject} className="sm:col-span-2">
            <Input value={draft.subject} readOnly={locked} onChange={(e) => patch({ subject: e.target.value })} placeholder="e.g. Supply, fabrication & erection of PEB warehouse" />
          </Field>
          <Field label="Quotation number" hint="Generated automatically per financial year.">
            <Input value={draft.number} readOnly className="tabular-nums" />
          </Field>
          <Field label="Related enquiry" optional>
            <NativeSelect value={draft.enquiryId ?? ''} disabled={locked} onChange={(e) => patch({ enquiryId: e.target.value || undefined })}>
              <option value="">None</option>
              {clientEnquiries.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.ref} — {e.service}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Quotation date" required>
            <Input type="date" value={draft.date} readOnly={locked} onChange={(e) => e.target.value && patch({ date: e.target.value })} />
          </Field>
          <Field label="Valid until" required error={errors.validUntil} hint={!errors.validUntil ? `${diffDays(draft.validUntil, draft.date)} days validity` : undefined}>
            <Input type="date" value={draft.validUntil} readOnly={locked} onChange={(e) => e.target.value && patch({ validUntil: e.target.value })} />
          </Field>
          <Field label="Prepared by">
            <NativeSelect value={draft.preparedBy} disabled={locked} onChange={(e) => patch({ preparedBy: e.target.value })}>
              {team.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Line items" description="Description, specification, quantity, unit, rate, discount and GST per line." />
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
          <Field label="Notes" optional hint="Printed below the terms.">
            <Textarea rows={3} value={draft.notes} readOnly={locked} onChange={(e) => patch({ notes: e.target.value })} className="text-[13px]" />
          </Field>
        </CardContent>
      </Card>
    </div>
  )

  const preview = (
    <div className="rounded-lg border border-border bg-muted/70 p-3 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold">Live preview</p>
        <p className="text-xs text-muted-foreground">A4 · updates as you type</p>
      </div>
      <ScaledDocument>{doc(draft)}</ScaledDocument>
    </div>
  )

  return (
    <>
      <PageHeader
        back={{ to: '/admin/quotations', label: 'Quotations' }}
        title={isNew ? 'New quotation' : draft.number}
        meta={
          <>
            <StatusBadge meta={quotationStatusMeta[display]} />
            {draft.revision > 1 && (
              <Badge tone="neutral" size="sm">
                Rev. {String(draft.revision).padStart(2, '0')}
              </Badge>
            )}
            {draft.sentAt && <span className="text-[13px] text-muted-foreground">Sent {formatDate(draft.sentAt)}</span>}
            {dirty && (
              <Badge tone="warning" size="sm" dot>
                Unsaved changes
              </Badge>
            )}
          </>
        }
        actions={actions}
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
            <Button size="sm" variant="outline" onClick={() => print(doc(draft), draft.number)}>
              <Download /> Download PDF
            </Button>
          </div>
          <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-8">
            <div className="mx-auto max-w-[794px]">
              <ScaledDocument>{doc(draft)}</ScaledDocument>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <SendDocumentDialog
        open={sendOpen}
        onOpenChange={setSendOpen}
        kind="quotation"
        number={draft.number}
        defaultTo={client?.email ?? ''}
        subject={`Quotation ${draft.number} — ${draft.subject}`}
        onConfirm={() => {
          const saved = persist({ quiet: true })
          if (!saved) return
          setStatus(saved.id, 'sent', user.id)
          toast.success(`Quotation ${saved.number} marked as sent`, { description: 'Email delivery is not connected in this prototype.' })
        }}
      />

      <ClientFormSheet
        open={clientOpen}
        onOpenChange={setClientOpen}
        title="Add client"
        onSubmit={(d) => {
          const c = addClient(d, user.id)
          patch({ clientId: c.id })
          setClientOpen(false)
          toast.success(`${c.company} added`)
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this draft?"
        description={`${draft.number} will be removed permanently.`}
        confirmLabel="Delete draft"
        onConfirm={() => {
          guard.release()
          remove(draft.id)
          toast.success('Draft deleted')
          navigate('/admin/quotations')
        }}
      />
      {guard.dialog}
      {portal}
    </>
  )
}
