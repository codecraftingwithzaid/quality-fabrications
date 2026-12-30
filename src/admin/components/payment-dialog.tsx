import * as React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { PAYMENT_MODES } from '@/data/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { todayKey } from '@/lib/dates'
import { buildInvoiceRows } from '@/lib/finance'
import { formatINR } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useCurrentUser } from '../lib/session'

const schema = z
  .object({
    invoiceId: z.string().min(1, 'Choose an invoice'),
    amount: z.string().min(1, 'Enter the amount received'),
    date: z.string().min(1, 'Enter the payment date'),
    mode: z.enum(PAYMENT_MODES),
    reference: z.string().trim(),
    note: z.string().trim().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.mode !== 'Cash' && !v.reference) ctx.addIssue({ code: 'custom', path: ['reference'], message: 'Enter the UTR, UPI or cheque reference' })
    if (v.date > todayKey()) ctx.addIssue({ code: 'custom', path: ['date'], message: 'Payment date cannot be in the future' })
  })
type Values = z.infer<typeof schema>

/** Records a full or partial payment against an issued invoice. */
export function RecordPaymentDialog({ open, onOpenChange, invoiceId }: { open: boolean; onOpenChange: (o: boolean) => void; invoiceId?: string }) {
  const invoices = useBusiness((s) => s.invoices)
  const clients = useBusiness((s) => s.clients)
  const payments = useBusiness((s) => s.payments)
  const record = useBusiness((s) => s.recordPayment)
  const user = useCurrentUser()
  const rows = React.useMemo(() => buildInvoiceRows(invoices, clients, payments).filter((r) => r.balance > 0), [invoices, clients, payments])
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    setValue,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  React.useEffect(() => {
    if (!open) return
    const row = rows.find((r) => r.invoice.id === invoiceId) ?? rows[0]
    reset({ invoiceId: row?.invoice.id ?? '', amount: row ? String(row.balance) : '', date: todayKey(), mode: 'NEFT', reference: '', note: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, invoiceId])

  const selected = rows.find((r) => r.invoice.id === watch('invoiceId'))
  const mode = watch('mode')

  const onSubmit = (v: Values) => {
    const amount = Number(v.amount.replace(/[^\d.]/g, ''))
    if (!selected) return
    if (!(amount > 0)) return setError('amount', { message: 'Amount must be more than zero' })
    if (amount > selected.balance + 0.5) return setError('amount', { message: `Cannot exceed the balance of ${formatINR(selected.balance, { decimals: true })}` })
    record({ invoiceId: selected.invoice.id, clientId: selected.invoice.clientId, amount, date: v.date, mode: v.mode, reference: v.reference, note: v.note ?? '', recordedBy: user.id }, user.id)
    const remaining = selected.balance - amount
    toast.success(`${formatINR(amount)} recorded`, { description: remaining > 0.5 ? `${formatINR(remaining)} still outstanding on ${selected.invoice.number}.` : `${selected.invoice.number} is now fully paid.` })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>Full or partial payments update the invoice balance and status automatically.</DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-4">
            {rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">No issued invoices have an outstanding balance.</p>
            ) : (
              <>
                <Field label="Invoice" required error={errors.invoiceId?.message}>
                  <NativeSelect
                    {...register('invoiceId', {
                      onChange: (e) => {
                        const r = rows.find((x) => x.invoice.id === e.target.value)
                        if (r) setValue('amount', String(r.balance))
                      },
                    })}
                    disabled={!!invoiceId}
                  >
                    {rows.map((r) => (
                      <option key={r.invoice.id} value={r.invoice.id}>
                        {r.invoice.number} — {r.client?.company} ({formatINR(r.balance)} due)
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                {selected && (
                  <dl className="grid grid-cols-3 gap-2 rounded-md bg-muted/70 p-3 text-[13px]">
                    <div>
                      <dt className="text-xs text-muted-foreground">Invoice total</dt>
                      <dd className="font-semibold tabular-nums">{formatINR(selected.totals.grandTotal)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Received</dt>
                      <dd className="font-semibold tabular-nums">{formatINR(selected.paid)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Balance</dt>
                      <dd className="font-semibold text-primary tabular-nums">{formatINR(selected.balance)}</dd>
                    </div>
                  </dl>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Amount received (₹)" required error={errors.amount?.message}>
                    <Input inputMode="decimal" {...register('amount')} />
                  </Field>
                  <Field label="Payment date" required error={errors.date?.message}>
                    <Input type="date" max={todayKey()} {...register('date')} />
                  </Field>
                  <Field label="Mode" required>
                    <NativeSelect {...register('mode')}>
                      {PAYMENT_MODES.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field label={mode === 'Cheque' ? 'Cheque number' : 'Reference / UTR'} required={mode !== 'Cash'} error={errors.reference?.message}>
                    <Input {...register('reference')} placeholder={mode === 'UPI' ? 'UPI transaction ID' : mode === 'Cash' ? 'Receipt no. (optional)' : 'e.g. UTR6031…'} />
                  </Field>
                </div>
                <Field label="Note" optional>
                  <Textarea rows={2} {...register('note')} placeholder="e.g. TDS deducted at 2%" />
                </Field>
              </>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={rows.length === 0}>
              Record payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
