import * as React from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Client } from '@/data/types'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { Switch } from '@/components/ui/controls'

export const INDIAN_STATES: [string, string][] = [
  ['01', 'Jammu & Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'], ['05', 'Uttarakhand'], ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'], ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'], ['12', 'Arunachal Pradesh'], ['13', 'Nagaland'], ['14', 'Manipur'], ['15', 'Mizoram'], ['16', 'Tripura'], ['17', 'Meghalaya'], ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'], ['21', 'Odisha'], ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'], ['24', 'Gujarat'], ['26', 'Dadra & Nagar Haveli and Daman & Diu'], ['27', 'Maharashtra'], ['29', 'Karnataka'], ['30', 'Goa'], ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'], ['34', 'Puducherry'], ['35', 'Andaman & Nicobar Islands'], ['36', 'Telangana'], ['37', 'Andhra Pradesh'], ['38', 'Ladakh'],
]
export const stateName = (code: string) => INDIAN_STATES.find(([c]) => c === code)?.[1] ?? ''

export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
const pincode = z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code')

const schema = z
  .object({
    company: z.string().trim().min(2, 'Enter the company name'),
    contactName: z.string().trim().min(2, 'Enter the contact person'),
    designation: z.string().trim().optional(),
    phone: z.string().trim().refine((v) => v.replace(/\D/g, '').replace(/^(91|0)/, '').length === 10, 'Enter a valid 10-digit phone number'),
    email: z.union([z.literal(''), z.email('Enter a valid email')]),
    industry: z.string().trim().optional(),
    website: z.string().trim().optional(),
    gstin: z.string().trim().toUpperCase().refine((v) => v === '' || GSTIN_RE.test(v), 'GSTIN should look like 23ABCDE1234F1Z5 (15 characters)'),
    billingLine1: z.string().trim().min(3, 'Enter the billing address'),
    billingLine2: z.string().trim().optional(),
    billingCity: z.string().trim().min(2, 'Enter the city'),
    billingState: z.string().min(2, 'Choose a state'),
    billingPincode: pincode,
    sameAsBilling: z.boolean(),
    shippingLine1: z.string().trim().optional(),
    shippingCity: z.string().trim().optional(),
    shippingState: z.string().optional(),
    shippingPincode: z.string().trim().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.gstin && v.gstin.slice(0, 2) !== v.billingState) ctx.addIssue({ code: 'custom', path: ['gstin'], message: `GSTIN state code ${v.gstin.slice(0, 2)} doesn't match the billing state (${v.billingState}).` })
    if (!v.sameAsBilling) {
      if (!v.shippingLine1 || v.shippingLine1.length < 3) ctx.addIssue({ code: 'custom', path: ['shippingLine1'], message: 'Enter the shipping address' })
      if (!v.shippingCity) ctx.addIssue({ code: 'custom', path: ['shippingCity'], message: 'Enter the city' })
      if (!v.shippingPincode || !/^[1-9]\d{5}$/.test(v.shippingPincode)) ctx.addIssue({ code: 'custom', path: ['shippingPincode'], message: 'Enter a 6-digit PIN code' })
    }
  })
type Values = z.infer<typeof schema>

export type ClientDraft = Omit<Client, 'id' | 'code' | 'createdAt' | 'notes' | 'status'>

function toValues(c?: Partial<Client>): Values {
  const same = !c?.shipping || JSON.stringify(c.shipping) === JSON.stringify(c.billing)
  return {
    company: c?.company ?? '',
    contactName: c?.contactName ?? '',
    designation: c?.designation ?? '',
    phone: c?.phone ?? '',
    email: c?.email ?? '',
    industry: c?.industry ?? '',
    website: c?.website ?? '',
    gstin: c?.gstin ?? '',
    billingLine1: c?.billing?.line1 ?? '',
    billingLine2: c?.billing?.line2 ?? '',
    billingCity: c?.billing?.city ?? '',
    billingState: c?.billing?.stateCode ?? '23',
    billingPincode: c?.billing?.pincode ?? '',
    sameAsBilling: same,
    shippingLine1: same ? '' : c?.shipping?.line1 ?? '',
    shippingCity: same ? '' : c?.shipping?.city ?? '',
    shippingState: same ? '23' : c?.shipping?.stateCode ?? '23',
    shippingPincode: same ? '' : c?.shipping?.pincode ?? '',
  }
}

/** Add / edit client in a side sheet, with GSTIN format and state-code checks. */
export function ClientFormSheet({ open, onOpenChange, initial, title, submitLabel = 'Save client', onSubmit }: { open: boolean; onOpenChange: (o: boolean) => void; initial?: Partial<Client>; title: string; submitLabel?: string; onSubmit: (draft: ClientDraft) => void }) {
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(initial) })
  const same = useWatch({ control, name: 'sameAsBilling' })
  React.useEffect(() => {
    if (open) reset(toValues(initial))
  }, [open, initial, reset])

  const submit = (v: Values) => {
    const billing = { line1: v.billingLine1, line2: v.billingLine2, city: v.billingCity, state: stateName(v.billingState), stateCode: v.billingState, pincode: v.billingPincode }
    const shipping = v.sameAsBilling ? billing : { line1: v.shippingLine1 ?? '', city: v.shippingCity ?? '', state: stateName(v.shippingState ?? '23'), stateCode: v.shippingState ?? '23', pincode: v.shippingPincode ?? '' }
    onSubmit({ company: v.company, contactName: v.contactName, designation: v.designation ?? '', phone: v.phone, email: v.email, industry: v.industry ?? '', website: v.website ?? '', gstin: v.gstin, pan: v.gstin ? v.gstin.slice(2, 12) : '', billing, shipping, enquiryId: initial?.enquiryId })
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[min(100vw,36rem)]" aria-describedby={undefined}>
        <form onSubmit={handleSubmit(submit)} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="border-b border-border px-5 py-4 pr-14">
            <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">Billing details appear on quotations and invoices.</p>
          </div>
          <div className="thin-scrollbar grid min-h-0 flex-1 content-start gap-6 overflow-y-auto px-5 py-5">
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="eyebrow mb-3 text-muted-foreground">Company</legend>
              <Field label="Company name" required error={errors.company?.message} className="sm:col-span-2">
                <Input {...register('company')} />
              </Field>
              <Field label="Industry" optional>
                <Input placeholder="e.g. Food processing" {...register('industry')} />
              </Field>
              <Field label="Website" optional>
                <Input placeholder="company.com" {...register('website')} />
              </Field>
              <Field label="GSTIN" optional error={errors.gstin?.message} hint="PAN is derived from the GSTIN automatically." className="sm:col-span-2">
                <Input className="uppercase tabular-nums" maxLength={15} placeholder="23ABCDE1234F1Z5" {...register('gstin')} />
              </Field>
            </fieldset>
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="eyebrow mb-3 text-muted-foreground">Primary contact</legend>
              <Field label="Contact person" required error={errors.contactName?.message}>
                <Input {...register('contactName')} />
              </Field>
              <Field label="Designation" optional>
                <Input {...register('designation')} />
              </Field>
              <Field label="Phone" required error={errors.phone?.message}>
                <Input type="tel" {...register('phone')} />
              </Field>
              <Field label="Email" optional error={errors.email?.message}>
                <Input type="email" {...register('email')} />
              </Field>
            </fieldset>
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="eyebrow mb-3 text-muted-foreground">Billing address</legend>
              <Field label="Address line 1" required error={errors.billingLine1?.message} className="sm:col-span-2">
                <Input {...register('billingLine1')} />
              </Field>
              <Field label="Address line 2" optional className="sm:col-span-2">
                <Input {...register('billingLine2')} />
              </Field>
              <Field label="City" required error={errors.billingCity?.message}>
                <Input {...register('billingCity')} />
              </Field>
              <Field label="PIN code" required error={errors.billingPincode?.message}>
                <Input inputMode="numeric" maxLength={6} {...register('billingPincode')} />
              </Field>
              <Field label="State" required hint="Decides CGST + SGST or IGST on documents." className="sm:col-span-2">
                <NativeSelect {...register('billingState')}>
                  {INDIAN_STATES.map(([c, n]) => (
                    <option key={c} value={c}>
                      {n} ({c})
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </fieldset>
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="eyebrow mb-3 text-muted-foreground">Shipping address</legend>
              <label className="flex items-center gap-3 text-[13px] font-semibold sm:col-span-2">
                <Switch checked={same} onCheckedChange={(v) => setValue('sameAsBilling', v, { shouldValidate: true })} /> Same as billing address
              </label>
              {!same && (
                <>
                  <Field label="Address" required error={errors.shippingLine1?.message} className="sm:col-span-2">
                    <Input {...register('shippingLine1')} />
                  </Field>
                  <Field label="City" required error={errors.shippingCity?.message}>
                    <Input {...register('shippingCity')} />
                  </Field>
                  <Field label="PIN code" required error={errors.shippingPincode?.message}>
                    <Input inputMode="numeric" maxLength={6} {...register('shippingPincode')} />
                  </Field>
                  <Field label="State" className="sm:col-span-2">
                    <NativeSelect {...register('shippingState')}>
                      {INDIAN_STATES.map(([c, n]) => (
                        <option key={c} value={c}>
                          {n} ({c})
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                </>
              )}
            </fieldset>
          </div>
          <div className="flex justify-end gap-2 border-t border-border bg-muted/50 px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{submitLabel}</Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
