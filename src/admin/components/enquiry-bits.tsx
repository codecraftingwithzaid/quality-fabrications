import * as React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useNavigate } from 'react-router'
import { Check, ChevronDown, MessageCircle, Phone } from 'lucide-react'
import { LEAD_SOURCES, LEAD_STATUSES, type Enquiry } from '@/data/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, Tooltip } from '@/components/ui/menu'
import { leadStatusMeta, type Tone } from '@/lib/status'
import { cn, telHref, whatsappHref } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { sortedVisible, useContent } from '@/store/content-store'
import { useCurrentUser } from '../lib/session'

export const toneBar: Record<Tone, string> = {
  neutral: 'bg-foreground/50',
  muted: 'bg-muted-foreground/50',
  accent: 'bg-primary',
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
}

/** Status badge that doubles as a menu to move the lead to another stage. */
export function LeadStatusMenu({ enquiry, size = 'sm', align = 'start' }: { enquiry: Enquiry; size?: 'sm' | 'md'; align?: 'start' | 'end' }) {
  const setStatus = useBusiness((s) => s.setEnquiryStatus)
  const user = useCurrentUser()
  const meta = leadStatusMeta[enquiry.status]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="group inline-flex max-w-full items-center gap-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40" aria-label={`Status: ${meta.label}. Change status`}>
          <Badge tone={meta.tone} size={size} dot>
            {meta.label}
          </Badge>
          <ChevronDown className="size-3.5 text-subtle-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-60">
        <DropdownMenuLabel>Move to stage</DropdownMenuLabel>
        {LEAD_STATUSES.map((st) => (
          <DropdownMenuItem
            key={st}
            onSelect={() => {
              setStatus(enquiry.id, st, user.id, st === 'lost' ? 'Not specified' : undefined)
              if (st !== enquiry.status) toast.success(`${enquiry.ref} moved to ${leadStatusMeta[st].label}`)
            }}
          >
            <span className={cn('size-2 rounded-full', toneBar[leadStatusMeta[st].tone])} aria-hidden />
            <span className="flex-1">{leadStatusMeta[st].label}</span>
            {st === enquiry.status && <Check className="text-primary!" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ContactActions({ enquiry, compact }: { enquiry: Pick<Enquiry, 'phone' | 'name' | 'ref'>; compact?: boolean }) {
  return (
    <div className="flex items-center gap-1">
      <Tooltip content={`Call ${enquiry.phone}`}>
        <Button asChild variant="ghost" size={compact ? 'icon-xs' : 'icon-sm'}>
          <a href={telHref(enquiry.phone)} aria-label={`Call ${enquiry.name}`}>
            <Phone />
          </a>
        </Button>
      </Tooltip>
      <Tooltip content="WhatsApp">
        <Button asChild variant="ghost" size={compact ? 'icon-xs' : 'icon-sm'}>
          <a href={whatsappHref(enquiry.phone, `Hello ${enquiry.name.split(' ')[0]}, this is Quality Fabrications regarding your enquiry ${enquiry.ref}.`)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${enquiry.name}`}>
            <MessageCircle />
          </a>
        </Button>
      </Tooltip>
    </div>
  )
}

const schema = z.object({
  name: z.string().trim().min(2, 'Enter the contact name'),
  company: z.string().trim().optional(),
  phone: z.string().trim().refine((v) => v.replace(/\D/g, '').replace(/^(91|0)/, '').length === 10, 'Enter a valid 10-digit phone number'),
  email: z.union([z.literal(''), z.email('Enter a valid email')]),
  service: z.string().min(1, 'Choose a service'),
  location: z.string().trim().min(2, 'Enter the project location'),
  source: z.enum(LEAD_SOURCES),
  assigneeId: z.string().optional(),
  estimatedValue: z.string().optional(),
  description: z.string().trim().min(10, 'Add a short description of the requirement'),
})
type Values = z.infer<typeof schema>

export function NewEnquiryDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const addEnquiry = useBusiness((s) => s.addEnquiry)
  const team = useBusiness((s) => s.team)
  const servicesAll = useContent((s) => s.services)
  const services = React.useMemo(() => sortedVisible(servicesAll), [servicesAll])
  const user = useCurrentUser()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { source: 'Phone call', assigneeId: user.id, email: '', service: '' } })

  const onSubmit = (v: Values) => {
    const e = addEnquiry({ ...v, company: v.company ?? '', email: v.email ?? '', assigneeId: v.assigneeId || undefined, estimatedValue: v.estimatedValue ? Number(v.estimatedValue.replace(/[^\d.]/g, '')) : undefined }, user.id)
    toast.success(`Enquiry ${e.ref} created`, { action: { label: 'Open', onClick: () => navigate(`/admin/enquiries/${e.id}`) } })
    reset()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>New enquiry</DialogTitle>
            <DialogDescription>Log a lead received by phone, WhatsApp, email or in person.</DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact name" required error={errors.name?.message}>
              <Input autoComplete="off" {...register('name')} />
            </Field>
            <Field label="Company" optional error={errors.company?.message}>
              <Input autoComplete="off" {...register('company')} />
            </Field>
            <Field label="Phone" required error={errors.phone?.message}>
              <Input type="tel" inputMode="tel" placeholder="+91 98XXX XXXXX" {...register('phone')} />
            </Field>
            <Field label="Email" optional error={errors.email?.message}>
              <Input type="email" {...register('email')} />
            </Field>
            <Field label="Service" required error={errors.service?.message}>
              <NativeSelect {...register('service')}>
                <option value="">Select…</option>
                {services.map((s) => (
                  <option key={s.id}>{s.title}</option>
                ))}
                <option>General enquiry</option>
              </NativeSelect>
            </Field>
            <Field label="Location" required error={errors.location?.message}>
              <Input placeholder="e.g. Dewas" {...register('location')} />
            </Field>
            <Field label="Source" required>
              <NativeSelect {...register('source')}>
                {LEAD_SOURCES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Assign to">
              <NativeSelect {...register('assigneeId')}>
                <option value="">Unassigned</option>
                {team
                  .filter((m) => m.status === 'active')
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </NativeSelect>
            </Field>
            <Field label="Estimated value (₹)" optional hint="Rough order value, used for pipeline totals.">
              <Input inputMode="numeric" placeholder="e.g. 1500000" {...register('estimatedValue')} />
            </Field>
            <Field label="Requirement" required error={errors.description?.message} className="sm:col-span-2">
              <Textarea rows={4} placeholder="Scope, sizes, material, quantity, timeline…" {...register('description')} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Create enquiry
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

