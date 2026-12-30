import * as React from 'react'
import { toast } from 'sonner'
import { Database, Download, RotateCcw, Upload } from 'lucide-react'
import type { CompanyProfile } from '@/data/types'
import { Logo, LogoMark } from '@/components/brand/logo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Field, FieldGroup } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/surface'
import { formatDate } from '@/lib/dates'
import { nextInvoiceNumber, nextQuotationNumber } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { formatBytes } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useContent } from '@/store/content-store'
import { STORE_KEYS } from '@/store/storage'
import { DemoNote, PageHeader } from '../components/bits'
import { useUnsavedGuard } from '../components/doc-actions'
import { GSTIN_RE, INDIAN_STATES, stateName } from '../components/client-form'
import { SaveBar } from '../components/editors'

function validate(c: CompanyProfile) {
  const e: Record<string, string> = {}
  if (c.name.trim().length < 2) e.name = 'Enter the company name'
  if (c.gstin && !GSTIN_RE.test(c.gstin)) e.gstin = 'GSTIN should be 15 characters, e.g. 23ABCDE1234F1Z5'
  else if (c.gstin && c.gstin.slice(0, 2) !== c.address.stateCode) e.gstin = `State code ${c.gstin.slice(0, 2)} doesn't match the registered state (${c.address.stateCode})`
  if (c.pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(c.pan)) e.pan = 'PAN should look like ABCDE1234F'
  if (!/^[1-9]\d{5}$/.test(c.address.pincode)) e.pincode = 'Enter a 6-digit PIN code'
  if (!/^\S+@\S+\.\S+$/.test(c.email)) e.email = 'Enter a valid email'
  if (c.bank.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(c.bank.ifsc) && !/^X+0+$/.test(c.bank.ifsc)) e.ifsc = 'IFSC should be 11 characters, e.g. SBIN0001234'
  if (!c.quotationPrefix.trim()) e.quotationPrefix = 'Enter a prefix'
  if (!c.invoicePrefix.trim()) e.invoicePrefix = 'Enter a prefix'
  if (c.defaultValidityDays < 1 || c.defaultValidityDays > 180) e.validity = 'Between 1 and 180 days'
  if (c.defaultPaymentDays < 0 || c.defaultPaymentDays > 180) e.payment = 'Between 0 and 180 days'
  return e
}

export default function SettingsPage() {
  useAdminTitle('Company Settings')
  const company = useContent((s) => s.company)
  const updateCompany = useContent((s) => s.updateCompany)
  const resetContent = useContent((s) => s.resetContent)
  const resetBusiness = useBusiness((s) => s.resetBusiness)
  const seededAt = useBusiness((s) => s.seededAt)
  const quotations = useBusiness((s) => s.quotations)
  const invoices = useBusiness((s) => s.invoices)
  const [draft, setDraft] = React.useState(company)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [resetOpen, setResetOpen] = React.useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(company)
  const guard = useUnsavedGuard(dirty)
  React.useEffect(() => setDraft(company), [company])
  const set = (p: Partial<CompanyProfile>) => setDraft((d) => ({ ...d, ...p }))
  const storageSize = Object.values(STORE_KEYS).reduce((t, k) => t + (localStorage.getItem(k)?.length ?? 0), 0) * 2

  const save = () => {
    const e = validate(draft)
    setErrors(e)
    if (Object.keys(e).length) return toast.error('Please fix the highlighted fields', { description: Object.values(e)[0] })
    updateCompany(draft)
    guard.release()
    toast.success('Company settings saved', { description: 'Quotations, invoices and the website now use these details.' })
  }

  const exportData = () => {
    const data = Object.fromEntries(Object.values(STORE_KEYS).map((k) => [k, JSON.parse(localStorage.getItem(k) ?? 'null')]))
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `quality-fabrications-data-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }

  return (
    <>
      <PageHeader title="Company Settings" description="Legal and tax details, bank account, document numbering and defaults." actions={<Button onClick={save} disabled={!dirty}>Save settings</Button>} />
      <DemoNote className="mb-4">Phone numbers, GSTIN, PAN and bank details are placeholders in a valid format. Replace them with your registered details before issuing real documents.</DemoNote>
      <Card>
        <CardContent className="grid gap-10 py-6 sm:py-8">
          <FieldGroup title="Company profile" description="Printed on quotations and invoices and used across the website.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Trading name" required error={errors.name}>
                <Input value={draft.name} onChange={(e) => set({ name: e.target.value })} />
              </Field>
              <Field label="Legal name">
                <Input value={draft.legalName} onChange={(e) => set({ legalName: e.target.value })} />
              </Field>
              <Field label="GSTIN" error={errors.gstin} hint={!errors.gstin && draft.gstin ? `State ${draft.gstin.slice(0, 2)} · PAN ${draft.gstin.slice(2, 12)}` : undefined}>
                <Input className="uppercase tabular-nums" maxLength={15} value={draft.gstin} onChange={(e) => set({ gstin: e.target.value.toUpperCase().trim() })} />
              </Field>
              <Field label="PAN" error={errors.pan}>
                <Input className="uppercase tabular-nums" maxLength={10} value={draft.pan} onChange={(e) => set({ pan: e.target.value.toUpperCase().trim() })} />
              </Field>
              <Field label="Tagline" className="sm:col-span-2">
                <Input value={draft.tagline} onChange={(e) => set({ tagline: e.target.value })} />
              </Field>
            </div>
          </FieldGroup>
          <FieldGroup title="Registered address" description="Decides the supplier state for GST (CGST + SGST vs IGST).">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Address" className="sm:col-span-2">
                <Input value={draft.address.line1} onChange={(e) => set({ address: { ...draft.address, line1: e.target.value } })} />
              </Field>
              <Field label="City">
                <Input value={draft.address.city} onChange={(e) => set({ address: { ...draft.address, city: e.target.value } })} />
              </Field>
              <Field label="PIN code" error={errors.pincode}>
                <Input inputMode="numeric" maxLength={6} value={draft.address.pincode} onChange={(e) => set({ address: { ...draft.address, pincode: e.target.value.replace(/\D/g, '') } })} />
              </Field>
              <Field label="State" className="sm:col-span-2" hint="Changing the state also changes how GST is split on new documents.">
                <NativeSelect value={draft.address.stateCode} onChange={(e) => set({ address: { ...draft.address, stateCode: e.target.value, state: stateName(e.target.value) } })}>
                  {INDIAN_STATES.map(([c, n]) => (
                    <option key={c} value={c}>
                      {n} ({c})
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
          </FieldGroup>
          <FieldGroup title="Contact" description="Also editable in Website Management.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone">
                <Input type="tel" value={draft.phone} onChange={(e) => set({ phone: e.target.value })} />
              </Field>
              <Field label="WhatsApp">
                <Input type="tel" value={draft.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} />
              </Field>
              <Field label="Email" error={errors.email}>
                <Input type="email" value={draft.email} onChange={(e) => set({ email: e.target.value })} />
              </Field>
              <Field label="Website">
                <Input value={draft.website} onChange={(e) => set({ website: e.target.value })} />
              </Field>
              <Field label="Business time zone" hint="Used for today, overdue and expired calculations." className="sm:col-span-2">
                <NativeSelect value={draft.timezone} onChange={(e) => set({ timezone: e.target.value })}>
                  <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+05:30)</option>
                </NativeSelect>
              </Field>
            </div>
          </FieldGroup>
          <FieldGroup title="Bank details" description="Printed on invoices for remittances.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Bank name">
                <Input value={draft.bank.name} onChange={(e) => set({ bank: { ...draft.bank, name: e.target.value } })} />
              </Field>
              <Field label="Account number">
                <Input value={draft.bank.account} onChange={(e) => set({ bank: { ...draft.bank, account: e.target.value } })} />
              </Field>
              <Field label="IFSC" error={errors.ifsc}>
                <Input className="uppercase" maxLength={11} value={draft.bank.ifsc} onChange={(e) => set({ bank: { ...draft.bank, ifsc: e.target.value.toUpperCase() } })} />
              </Field>
              <Field label="Branch">
                <Input value={draft.bank.branch} onChange={(e) => set({ bank: { ...draft.bank, branch: e.target.value } })} />
              </Field>
            </div>
          </FieldGroup>
          <FieldGroup title="Documents" description="Numbering restarts each financial year (April–March).">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Quotation prefix" error={errors.quotationPrefix} hint={`Next: ${nextQuotationNumber(quotations, draft.quotationPrefix)}`}>
                <Input value={draft.quotationPrefix} onChange={(e) => set({ quotationPrefix: e.target.value.toUpperCase() })} />
              </Field>
              <Field label="Invoice prefix" error={errors.invoicePrefix} hint={`Next: ${nextInvoiceNumber(invoices, draft.invoicePrefix)}`}>
                <Input value={draft.invoicePrefix} onChange={(e) => set({ invoicePrefix: e.target.value.toUpperCase() })} />
              </Field>
              <Field label="Quotation validity (days)" error={errors.validity}>
                <Input type="number" min={1} value={draft.defaultValidityDays} onChange={(e) => set({ defaultValidityDays: Number(e.target.value) })} />
              </Field>
              <Field label="Payment terms (days)" error={errors.payment}>
                <Input type="number" min={0} value={draft.defaultPaymentDays} onChange={(e) => set({ defaultPaymentDays: Number(e.target.value) })} />
              </Field>
              <Field label="Default quotation terms" hint="One term per line." className="sm:col-span-2">
                <Textarea rows={6} value={draft.quotationTerms.join('\n')} onChange={(e) => set({ quotationTerms: e.target.value.split('\n') })} className="text-[13px]" />
              </Field>
              <Field label="Default invoice terms" hint="One term per line." className="sm:col-span-2">
                <Textarea rows={4} value={draft.invoiceTerms.join('\n')} onChange={(e) => set({ invoiceTerms: e.target.value.split('\n') })} className="text-[13px]" />
              </Field>
              <Field label="Authorised signatory">
                <Input value={draft.signatory.name} onChange={(e) => set({ signatory: { ...draft.signatory, name: e.target.value } })} />
              </Field>
              <Field label="Designation">
                <Input value={draft.signatory.designation} onChange={(e) => set({ signatory: { ...draft.signatory, designation: e.target.value } })} />
              </Field>
            </div>
          </FieldGroup>
          <FieldGroup title="Branding" description="Temporary typographic identity until the final logo is supplied.">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid place-items-center rounded-lg border border-border bg-[#f5f3ef] p-8">
                <Logo />
              </div>
              <div className="grid place-items-center rounded-lg border border-border bg-[#0b0c0e] p-8">
                <Logo tone="light" />
              </div>
              <div className="flex items-center gap-3 sm:col-span-2">
                <LogoMark className="size-10" />
                <p className="flex-1 text-[13px] text-muted-foreground">The monogram is used as favicon and on documents. Logo upload will be enabled once the final artwork is ready.</p>
                <Button variant="outline" size="sm" disabled>
                  <Upload /> Upload logo
                </Button>
              </div>
            </div>
          </FieldGroup>
          <FieldGroup title="Data" description="This prototype stores everything in your browser.">
            <div className="grid gap-3 rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center gap-3">
                <Database className="size-5 text-muted-foreground" />
                <div className="min-w-0 flex-1 text-[13px]">
                  <p className="font-semibold">Browser storage</p>
                  <p className="text-muted-foreground">
                    About {formatBytes(storageSize)} used · demo data generated {formatDate(seededAt, 'datetime')}
                  </p>
                </div>
                <Badge tone="neutral" size="sm">
                  localStorage
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={exportData}>
                  <Download /> Export data (JSON)
                </Button>
                <Button variant="danger-outline" size="sm" onClick={() => setResetOpen(true)}>
                  <RotateCcw /> Reset demo data
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Reset regenerates sample enquiries, quotations and invoices with dates relative to today, and restores the website content.</p>
            </div>
          </FieldGroup>
        </CardContent>
      </Card>
      <SaveBar dirty={dirty} onSave={save} onReset={() => setDraft(company)} label="Save settings" />
      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset all demo data?"
        description="All enquiries, clients, quotations, invoices, payments, projects, documents and website edits made in this browser will be replaced with fresh sample data."
        confirmLabel="Reset data"
        onConfirm={() => {
          guard.release()
          resetBusiness()
          resetContent()
          toast.success('Demo data reset')
        }}
      />
      {guard.dialog}
    </>
  )
}
