import * as React from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AnimatePresence, m as motion } from 'motion/react'
import { ArrowUpRight, Check, CircleAlert, FileText, LoaderCircle, MessageCircle, Paperclip, ShieldCheck, Upload, X } from 'lucide-react'
import type { Attachment, LeadSource } from '@/data/types'
import { cn, formatBytes, uid, whatsappHref } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { sortedVisible, useContent } from '@/store/content-store'
import { EASE } from './motion'
import { PlateButton } from './primitives'

/* ----------------------------------------------------------- Controls */

const control =
  'w-full rounded-none border border-ink/15 bg-white px-4 text-[15px] text-ink shadow-[0_1px_0_rgb(11_12_14/0.03)] transition-[border-color,box-shadow] outline-none placeholder:text-stone-500 hover:border-ink/30 focus:border-copper focus:ring-3 focus:ring-copper/15 aria-invalid:border-[#b3261e] aria-invalid:ring-[#b3261e]/10'

function SiteField({ label, hint, error, optional, required, children, className }: { label: string; hint?: string; error?: string; optional?: boolean; required?: boolean; children: React.ReactElement<Record<string, unknown>>; className?: string }) {
  const id = React.useId()
  const controlId = (children.props.id as string) ?? id
  const hintId = hint ? `${controlId}-hint` : undefined
  const errorId = error ? `${controlId}-error` : undefined
  return (
    <div className={cn('grid content-start gap-2.5', className)}>
      <label htmlFor={controlId} className="eyebrow flex items-center gap-1.5 text-[11px] text-stone-700">
        {label}
        {required && (
          <span className="text-copper" aria-hidden>
            *
          </span>
        )}
        {optional && <span className="tracking-normal text-stone-500 normal-case">(optional)</span>}
      </label>
      {React.cloneElement(children, { id: controlId, 'aria-invalid': error ? true : undefined, 'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined, 'aria-required': required || undefined })}
      {hint && !error && (
        <p id={hintId} className="text-[13px] leading-relaxed text-stone-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-[13px] font-medium text-[#b3261e]">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  )
}

const SiteInput = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(function SiteInput({ className, ...props }, ref) {
  return <input ref={ref} className={cn(control, 'h-14', className)} {...props} />
})
const SiteTextarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<'textarea'>>(function SiteTextarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(control, 'min-h-40 resize-y py-3.5 leading-relaxed', className)} {...props} />
})
const SiteSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<'select'>>(function SiteSelect({ className, children, ...props }, ref) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(control, 'h-14 appearance-none pr-11', className)} {...props}>
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-stone-600" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="m4 6 4 4 4-4" />
      </svg>
    </div>
  )
})

/* ----------------------------------------------------------- Validation */

const phoneRule = z
  .string()
  .trim()
  .min(1, 'Enter a phone number we can call')
  .refine((v) => {
    const d = v.replace(/\D/g, '').replace(/^(91|0)/, '')
    return d.length === 10
  }, 'Enter a valid 10-digit number, e.g. 98XXX XXXXX')

const baseSchema = {
  name: z.string().trim().min(2, 'Please enter your full name').max(80, 'Name is too long'),
  company: z.string().trim().max(120, 'Company name is too long').optional(),
  phone: phoneRule,
  email: z.string().trim().min(1, 'Enter your email address').pipe(z.email('Enter a valid email address')),
  consent: z.boolean().refine((v) => v, 'Please confirm so we can contact you about this enquiry'),
  website: z.string().optional(),
}

const quoteSchema = z.object({
  ...baseSchema,
  service: z.string().min(1, 'Select the service you need'),
  location: z.string().trim().min(2, 'Where is the project or delivery location?').max(120),
  description: z.string().trim().min(20, 'Describe the requirement in at least 20 characters').max(3000, 'Please keep it under 3,000 characters'),
  budget: z.string().optional(),
})

const contactSchema = z.object({
  ...baseSchema,
  service: z.string().optional(),
  description: z.string().trim().min(10, 'Please write at least a short message').max(2000, 'Please keep it under 2,000 characters'),
})

type QuoteValues = z.infer<typeof quoteSchema>
type ContactValues = z.infer<typeof contactSchema>

const BUDGETS = ['Under ₹5 lakh', '₹5–25 lakh', '₹25 lakh – ₹1 crore', 'Above ₹1 crore', 'Not sure yet']
const ACCEPT = ['.pdf', '.dwg', '.dxf', '.step', '.stp', '.jpg', '.jpeg', '.png', '.zip']
const MAX_FILES = 5
const MAX_BYTES = 20 * 1024 * 1024
const RATE_KEY = 'qf-last-enquiry'

/** Bot heuristics: honeypot field, minimum fill time, one submission per minute per browser. */
function spamCheck(startedAt: number, honeypot?: string): 'bot' | 'rate' | 'ok' {
  if (honeypot) return 'bot'
  if (Date.now() - startedAt < 2500) return 'bot'
  const last = Number(localStorage.getItem(RATE_KEY) ?? 0)
  if (Date.now() - last < 60_000) return 'rate'
  return 'ok'
}

/* ----------------------------------------------------------- Dropzone */

function FileDropzone({ files, onChange, error, onError }: { files: Attachment[]; onChange: (f: Attachment[]) => void; error?: string; onError: (msg?: string) => void }) {
  const input = React.useRef<HTMLInputElement>(null)
  const [over, setOver] = React.useState(false)
  const add = (list: FileList | null) => {
    if (!list) return
    const next = [...files]
    for (const f of Array.from(list)) {
      const ext = `.${f.name.split('.').pop()?.toLowerCase()}`
      if (!ACCEPT.includes(ext)) {
        onError(`${f.name}: file type not supported. Use PDF, DWG, DXF, STEP, JPG, PNG or ZIP.`)
        continue
      }
      if (f.size > MAX_BYTES) {
        onError(`${f.name} is larger than 20 MB. Share large files by email or a download link.`)
        continue
      }
      if (next.length >= MAX_FILES) {
        onError(`You can attach up to ${MAX_FILES} files.`)
        break
      }
      next.push({ id: uid('att'), name: f.name, size: f.size, type: f.type || ext, url: URL.createObjectURL(f) })
    }
    onChange(next)
  }
  return (
    <div className="grid gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          onError(undefined)
          add(e.dataTransfer.files)
        }}
        className={cn('relative grid place-items-center border border-dashed px-6 py-9 text-center transition-colors', over ? 'border-copper bg-copper-100/60' : 'border-ink/25 bg-white hover:border-ink/45', error && 'border-[#b3261e]')}
      >
        <Upload className="size-6 text-copper" strokeWidth={1.5} aria-hidden />
        <p className="mt-3 text-[15px] font-semibold text-ink">
          Drop drawings here or{' '}
          <button type="button" onClick={() => input.current?.click()} className="text-copper underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-copper">
            browse files
          </button>
        </p>
        <p className="mt-1.5 text-[13px] text-stone-600">PDF, DWG, DXF, STEP, JPG, PNG or ZIP · up to {MAX_FILES} files, 20 MB each</p>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT.join(',')}
          className="sr-only"
          aria-label="Attach drawings or documents"
          onChange={(e) => {
            onError(undefined)
            add(e.target.files)
            e.target.value = ''
          }}
        />
      </div>
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-[13px] font-medium text-[#b3261e]">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      {files.length > 0 && (
        <ul className="grid gap-2" aria-label="Attached files">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 border border-ink/12 bg-white px-4 py-3">
              <FileText className="size-4 shrink-0 text-copper" strokeWidth={1.75} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.name}</span>
              <span className="spec shrink-0 text-xs text-stone-600">{formatBytes(f.size)}</span>
              <button type="button" onClick={() => onChange(files.filter((x) => x.id !== f.id))} className="grid size-8 place-items-center text-stone-600 hover:text-ink" aria-label={`Remove ${f.name}`}>
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ----------------------------------------------------------- Shared bits */

function Honeypot({ register }: { register: ReturnType<typeof useForm<{ website?: string }>>['register'] }) {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Leave this field empty
        <input tabIndex={-1} autoComplete="off" {...register('website')} />
      </label>
    </div>
  )
}

function Consent({ error, register }: { error?: string; register: React.ComponentProps<'input'> }) {
  return (
    <div className="grid gap-2">
      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-stone-700">
        <input type="checkbox" className="mt-0.5 size-[18px] shrink-0 accent-[#b4541c]" aria-invalid={error ? true : undefined} {...register} />
        <span>
          I agree to be contacted about this enquiry. Details are handled as described in the{' '}
          <Link to="/privacy" className="font-semibold text-ink underline underline-offset-4">
            privacy policy
          </Link>
          .
        </span>
      </label>
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-[13px] font-medium text-[#b3261e]">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  )
}

function SubmitRow({ submitting, label, formError }: { submitting: boolean; label: string; formError?: string }) {
  return (
    <div className="grid gap-4">
      {formError && (
        <p role="alert" className="flex items-start gap-2 border border-[#b3261e]/30 bg-[#b3261e]/5 px-4 py-3 text-sm font-medium text-[#8c1d17]">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {formError}
        </p>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PlateButton type="submit" disabled={submitting} loading={submitting} className="w-full sm:w-auto" icon={submitting ? <LoaderCircle className="size-[18px] animate-spin" /> : undefined}>
          {submitting ? 'Sending…' : label}
        </PlateButton>
        <p className="flex items-center gap-2 text-[13px] text-stone-600">
          <ShieldCheck className="size-4 text-stone-500" strokeWidth={1.75} aria-hidden />
          Spam-filtered. Your details are never shared.
        </p>
      </div>
    </div>
  )
}

export function SuccessPanel({ name, reference, onReset }: { name: string; reference: string; onReset: () => void }) {
  const company = useContent((s) => s.company)
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => ref.current?.focus(), [])
  return (
    <motion.div ref={ref} tabIndex={-1} role="status" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} className="border border-ink/12 bg-white p-7 outline-none sm:p-10">
      <span className="grid size-12 place-items-center bg-copper text-white">
        <Check className="size-6" strokeWidth={2} aria-hidden />
      </span>
      <h2 className="mt-7 font-display text-[30px] leading-tight font-medium tracking-tight sm:text-[36px]">Thank you, {name.split(' ')[0]}. Your enquiry is with our team.</h2>
      <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-stone-600">
        Reference <span className="spec font-semibold text-ink">{reference}</span>. Keep it handy if you call or message us.
      </p>
      <ol className="mt-8 grid gap-4 border-t border-ink/12 pt-7 sm:grid-cols-3">
        {[
          ['Review', 'An engineer reviews your requirement and drawings.'],
          ['Clarify', 'We call to confirm scope, site details and timelines.'],
          ['Quote', 'You receive a budgetary estimate or detailed quotation.'],
        ].map(([t, d], i) => (
          <li key={t} className="grid gap-1.5">
            <span className="spec text-xs text-copper">{String(i + 1).padStart(2, '0')}</span>
            <span className="font-display text-lg font-medium">{t}</span>
            <span className="text-sm leading-relaxed text-stone-600">{d}</span>
          </li>
        ))}
      </ol>
      <div className="mt-9 flex flex-col gap-3 sm:flex-row">
        <a
          href={whatsappHref(company.whatsapp, `Hello, I just sent enquiry ${reference} on your website.`)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-12 items-center justify-center gap-2 bg-ink px-5 text-sm font-semibold text-paper hover:bg-graphite-800"
        >
          <MessageCircle className="size-4" strokeWidth={1.75} /> Follow up on WhatsApp
        </a>
        <Link to="/projects" className="inline-flex h-12 items-center justify-center gap-2 px-5 text-sm font-semibold ring-1 ring-ink/20 ring-inset hover:bg-ink/[0.04]">
          Browse our projects <ArrowUpRight className="size-4" strokeWidth={1.75} />
        </Link>
        <button type="button" onClick={onReset} className="h-12 px-2 text-sm font-semibold text-stone-600 underline-offset-4 hover:text-ink hover:underline">
          Send another enquiry
        </button>
      </div>
    </motion.div>
  )
}

function useEnquirySubmit(source: LeadSource) {
  const addEnquiry = useBusiness((s) => s.addEnquiry)
  const track = useContent((s) => s.track)
  const { pathname } = useLocation()
  const [startedAt] = React.useState(() => Date.now())
  const [state, setState] = React.useState<{ status: 'idle' | 'submitting' | 'done'; reference?: string; name?: string; error?: string }>({ status: 'idle' })

  const submit = async (values: { name: string; company?: string; phone: string; email: string; service?: string; location?: string; description: string; budget?: string; website?: string }, attachments: Attachment[]) => {
    const verdict = spamCheck(startedAt, values.website)
    if (verdict === 'rate') {
      setState({ status: 'idle', error: 'You sent an enquiry less than a minute ago. Please wait a moment before sending another.' })
      return false
    }
    setState({ status: 'submitting' })
    // Short pause so the sending state is visible; the prototype stores enquiries in this browser.
    await new Promise((r) => setTimeout(r, 900))
    if (verdict === 'bot') {
      setState({ status: 'done', reference: 'QF-ENQ', name: values.name })
      return true
    }
    const e = addEnquiry({
      name: values.name,
      company: values.company ?? '',
      phone: values.phone,
      email: values.email,
      service: values.service || 'General enquiry',
      location: values.location ?? '',
      description: values.description,
      budget: values.budget || undefined,
      source,
      attachments,
    })
    localStorage.setItem(RATE_KEY, String(Date.now()))
    track(source === 'Quote request' ? 'quote_submit' : 'contact_submit', pathname)
    setState({ status: 'done', reference: e.ref, name: values.name })
    return true
  }
  return { state, setState, submit }
}

/* ----------------------------------------------------------- Quote form */

export function QuoteForm() {
  const [params] = useSearchParams()
  const servicesAll = useContent((s) => s.services)
  const services = React.useMemo(() => sortedVisible(servicesAll), [servicesAll])
  const preset = services.find((s) => s.slug === params.get('service'))?.title ?? ''
  const [files, setFiles] = React.useState<Attachment[]>([])
  const [fileError, setFileError] = React.useState<string>()
  const { state, setState, submit } = useEnquirySubmit('Quote request')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<QuoteValues>({ resolver: zodResolver(quoteSchema), defaultValues: { service: preset, consent: false, budget: '' }, mode: 'onTouched' })

  const onValid = async (values: QuoteValues) => {
    const ok = await submit(values, files)
    if (ok) {
      reset()
      setFiles([])
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  if (state.status === 'done') return <SuccessPanel name={state.name ?? ''} reference={state.reference ?? ''} onReset={() => setState({ status: 'idle' })} />

  return (
    <form noValidate onSubmit={handleSubmit(onValid, () => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())} className="relative grid gap-14" aria-label="Request a quote">
      <Honeypot register={register as never} />
      <FormSection index="01" title="Your details" description="So our engineer can reach you directly.">
        <div className="grid gap-6 sm:grid-cols-2">
          <SiteField label="Full name" required error={errors.name?.message}>
            <SiteInput autoComplete="name" placeholder="e.g. Ankit Sharma" {...register('name')} />
          </SiteField>
          <SiteField label="Company name" optional error={errors.company?.message}>
            <SiteInput autoComplete="organization" placeholder="Company or firm" {...register('company')} />
          </SiteField>
          <SiteField label="Phone number" required error={errors.phone?.message} hint="We usually call within one working day.">
            <SiteInput type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98XXX XXXXX" {...register('phone')} />
          </SiteField>
          <SiteField label="Email" required error={errors.email?.message}>
            <SiteInput type="email" inputMode="email" autoComplete="email" placeholder="name@company.com" {...register('email')} />
          </SiteField>
        </div>
      </FormSection>

      <FormSection index="02" title="Project" description="The more we know, the more accurate the quote.">
        <div className="grid gap-6 sm:grid-cols-2">
          <SiteField label="Service required" required error={errors.service?.message}>
            <SiteSelect {...register('service')}>
              <option value="">Select a service</option>
              {services.map((s) => (
                <option key={s.id} value={s.title}>
                  {s.title}
                </option>
              ))}
              <option value="Not sure — need advice">Not sure — need advice</option>
            </SiteSelect>
          </SiteField>
          <SiteField label="Project location" required error={errors.location?.message}>
            <SiteInput autoComplete="address-level2" placeholder="City or site, e.g. Pithampur" {...register('location')} />
          </SiteField>
          <SiteField label="Project description" required error={errors.description?.message} hint="Dimensions, material grade, quantity, finish and required date." className="sm:col-span-2">
            <SiteTextarea placeholder="e.g. 24 m span shed, 18,000 sq ft, IS 2062 E250, painted, erection required by March" {...register('description')} />
          </SiteField>
        </div>
      </FormSection>

      <FormSection index="03" title="Drawings & budget" description="Optional, but they speed up the estimate considerably.">
        <div className="grid gap-6">
          <div className="grid gap-2.5">
            <p className="eyebrow flex items-center gap-1.5 text-[11px] text-stone-700">
              <Paperclip className="size-3.5" aria-hidden /> Drawings or documents <span className="tracking-normal text-stone-500 normal-case">(optional)</span>
            </p>
            <FileDropzone files={files} onChange={setFiles} error={fileError} onError={setFileError} />
          </div>
          <SiteField label="Approximate budget" optional>
            <SiteSelect {...register('budget')}>
              <option value="">Prefer not to say</option>
              {BUDGETS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </SiteSelect>
          </SiteField>
          <Consent error={errors.consent?.message} register={register('consent')} />
        </div>
      </FormSection>

      <SubmitRow submitting={state.status === 'submitting'} label="Send enquiry" formError={state.error} />
    </form>
  )
}

function FormSection({ index, title, description, children }: { index: string; title: string; description: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-7 border-t border-ink/12 pt-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden>
        <p className="spec text-xs text-copper">{index}</p>
        <p className="mt-2 font-display text-[22px] leading-tight font-medium tracking-tight">{title}</p>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </fieldset>
  )
}

/* ----------------------------------------------------------- Contact form */

export function ContactForm() {
  const servicesAll = useContent((s) => s.services)
  const services = React.useMemo(() => sortedVisible(servicesAll), [servicesAll])
  const { state, setState, submit } = useEnquirySubmit('Website form')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactValues>({ resolver: zodResolver(contactSchema), defaultValues: { consent: false, service: '' }, mode: 'onTouched' })

  const onValid = async (values: ContactValues) => {
    if (await submit(values, [])) reset()
  }

  return (
    <AnimatePresence mode="wait">
      {state.status === 'done' ? (
        <SuccessPanel key="done" name={state.name ?? ''} reference={state.reference ?? ''} onReset={() => setState({ status: 'idle' })} />
      ) : (
        <motion.form key="form" noValidate onSubmit={handleSubmit(onValid, () => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())} className="relative grid gap-6" aria-label="Contact form" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Honeypot register={register as never} />
          <div className="grid gap-6 sm:grid-cols-2">
            <SiteField label="Full name" required error={errors.name?.message}>
              <SiteInput autoComplete="name" placeholder="Your name" {...register('name')} />
            </SiteField>
            <SiteField label="Company name" optional error={errors.company?.message}>
              <SiteInput autoComplete="organization" placeholder="Company or firm" {...register('company')} />
            </SiteField>
            <SiteField label="Phone number" required error={errors.phone?.message}>
              <SiteInput type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98XXX XXXXX" {...register('phone')} />
            </SiteField>
            <SiteField label="Email" required error={errors.email?.message}>
              <SiteInput type="email" inputMode="email" autoComplete="email" placeholder="name@company.com" {...register('email')} />
            </SiteField>
            <SiteField label="Topic" optional className="sm:col-span-2">
              <SiteSelect {...register('service')}>
                <option value="">General enquiry</option>
                {services.map((s) => (
                  <option key={s.id} value={s.title}>
                    {s.title}
                  </option>
                ))}
                <option value="Workshop visit">Workshop visit</option>
                <option value="Vendor registration">Vendor registration</option>
              </SiteSelect>
            </SiteField>
            <SiteField label="Message" required error={errors.description?.message} className="sm:col-span-2">
              <SiteTextarea className="min-h-36" placeholder="How can we help?" {...register('description')} />
            </SiteField>
          </div>
          <Consent error={errors.consent?.message} register={register('consent')} />
          <SubmitRow submitting={state.status === 'submitting'} label="Send message" formError={state.error} />
        </motion.form>
      )}
    </AnimatePresence>
  )
}
