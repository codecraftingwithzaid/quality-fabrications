import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useNavigate } from 'react-router'
import type { Project } from '@/data/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { addDaysKey, diffDays, financialYear, todayKey } from '@/lib/dates'
import { computeTotals, isInterstate } from '@/lib/finance'
import { uid } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useCurrentUser } from '../lib/session'

const schema = z
  .object({
    name: z.string().trim().min(3, 'Enter a project name'),
    clientId: z.string().min(1, 'Choose the client'),
    quotationId: z.string().optional(),
    value: z.string().min(1, 'Enter the contract value'),
    startDate: z.string().min(1, 'Enter the start date'),
    expectedCompletion: z.string().min(1, 'Enter the expected completion'),
    managerId: z.string().min(1, 'Assign a project manager'),
    location: z.string().trim().min(2, 'Enter the site location'),
    tonnage: z.string().optional(),
    description: z.string().trim().optional(),
  })
  .refine((v) => v.expectedCompletion > v.startDate, { path: ['expectedCompletion'], message: 'Completion must be after the start date' })
type Values = z.infer<typeof schema>

const WEIGHTS = [0.06, 0.12, 0.14, 0.34, 0.1, 0.08, 0.1, 0.06]

export function NewProjectDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const clients = useBusiness((s) => s.clients)
  const quotations = useBusiness((s) => s.quotations)
  const projects = useBusiness((s) => s.projects)
  const team = useBusiness((s) => s.team)
  const saveProject = useBusiness((s) => s.saveProject)
  const user = useCurrentUser()
  const navigate = useNavigate()
  const today = todayKey()
  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { startDate: today, expectedCompletion: addDaysKey(today, 45), managerId: 'u-vikram', clientId: '', quotationId: '', value: '' } })
  const clientId = useWatch({ control, name: 'clientId' })
  const accepted = quotations.filter((q) => q.clientId === clientId && q.status === 'accepted' && !projects.some((p) => p.quotationId === q.id))

  const onSubmit = (v: Values) => {
    const duration = diffDays(v.expectedCompletion, v.startDate)
    let cursor = 0
    const stages = WEIGHTS.map((w) => {
      cursor += w * duration
      return { plannedEnd: addDaysKey(v.startDate, Math.round(cursor)) }
    })
    const seq = projects.length + 31
    const project: Project = {
      id: uid('prj'),
      code: `QF-PRJ-${financialYear(v.startDate).replace('-', '')}-${String(seq).padStart(3, '0')}`,
      name: v.name,
      clientId: v.clientId,
      quotationId: v.quotationId || undefined,
      value: Number(v.value.replace(/[^\d.]/g, '')) || 0,
      startDate: v.startDate,
      expectedCompletion: v.expectedCompletion,
      managerId: v.managerId,
      stage: 0,
      health: 'on_track',
      description: v.description ?? '',
      location: v.location,
      tonnage: Number(v.tonnage) || 0,
      stages,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    saveProject(project, user.id)
    toast.success(`${project.code} created`)
    reset()
    onOpenChange(false)
    navigate(`/admin/projects/${project.id}`)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>New fabrication project</DialogTitle>
            <DialogDescription>Milestones are planned automatically across the eight stages and can be tracked from the project page.</DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Project name" required error={errors.name?.message} className="sm:col-span-2">
              <Input placeholder="e.g. Warehouse extension — Phase 2" {...register('name')} />
            </Field>
            <Field label="Client" required error={errors.clientId?.message}>
              <NativeSelect {...register('clientId')}>
                <option value="">Select…</option>
                {[...clients]
                  .sort((a, b) => a.company.localeCompare(b.company))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company}
                    </option>
                  ))}
              </NativeSelect>
            </Field>
            <Field label="From accepted quotation" optional hint={clientId && accepted.length === 0 ? 'No accepted quotations without a project.' : undefined}>
              <NativeSelect
                {...register('quotationId', {
                  onChange: (e) => {
                    const q = quotations.find((x) => x.id === e.target.value)
                    if (!q) return
                    const t = computeTotals(q, isInterstate(clients.find((c) => c.id === q.clientId)))
                    setValue('value', String(Math.round(t.taxable)))
                    setValue('name', q.subject.split('—')[0]!.trim())
                  },
                })}
                disabled={!clientId}
              >
                <option value="">None</option>
                {accepted.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.number} — {q.subject}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Contract value (₹, before GST)" required error={errors.value?.message}>
              <Input inputMode="numeric" {...register('value')} />
            </Field>
            <Field label="Steel tonnage (MT)" optional>
              <Input inputMode="decimal" {...register('tonnage')} />
            </Field>
            <Field label="Start date" required error={errors.startDate?.message}>
              <Input type="date" {...register('startDate')} />
            </Field>
            <Field label="Expected completion" required error={errors.expectedCompletion?.message}>
              <Input type="date" {...register('expectedCompletion')} />
            </Field>
            <Field label="Project manager" required error={errors.managerId?.message}>
              <NativeSelect {...register('managerId')}>
                {team
                  .filter((m) => m.status === 'active')
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.title}
                    </option>
                  ))}
              </NativeSelect>
            </Field>
            <Field label="Site location" required error={errors.location?.message}>
              <Input placeholder="e.g. Pithampur" {...register('location')} />
            </Field>
            <Field label="Description" optional className="sm:col-span-2">
              <Textarea rows={3} {...register('description')} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Create project</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
