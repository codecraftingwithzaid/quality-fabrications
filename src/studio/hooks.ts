import * as React from 'react'
import { toast } from 'sonner'
import { useCurrentUser } from '@/admin/lib/session'
import { useBusiness } from '@/store/business-store'
import { can, studioRoleOf, type Capability } from './access'
import { commercialIndex, effectiveStatus } from './commerce'
import { useStudio } from './store/studio-store'
import type { EffectiveStatus } from './types'

export function useStudioAccess() {
  const user = useCurrentUser()
  const access = useStudio((s) => s.settings.access)
  return React.useMemo(() => {
    const role = studioRoleOf(user, access)
    return { user, role, can: (c: Capability) => can(role, c) }
  }, [user, access])
}

/** Read-time commercial state per project (order, quotation, invoice, payments). */
export function useCommercialIndex() {
  const orders = useStudio((s) => s.orders)
  const quotations = useBusiness((s) => s.quotations)
  const invoices = useBusiness((s) => s.invoices)
  const clients = useBusiness((s) => s.clients)
  const payments = useBusiness((s) => s.payments)
  return React.useMemo(() => commercialIndex(orders, { quotations, invoices, clients, payments }), [orders, quotations, invoices, clients, payments])
}

/** The one status selector used by lists, counters, dashboards and filters. */
export function useEffectiveStatuses() {
  const projects = useStudio((s) => s.projects)
  const index = useCommercialIndex()
  return React.useMemo(() => new Map<string, EffectiveStatus>(projects.map((p) => [p.id, effectiveStatus(p, index(p.id))])), [projects, index])
}

export type RunResult<T> = { ok: true; value: T } | { ok: false; value: undefined }

/**
 * Runs a store action, reporting failures (including access errors) as toasts.
 * Check `.ok` for success: most store actions return nothing, so the value alone
 * cannot tell success from failure.
 */
export function useRun() {
  return React.useCallback(<T,>(fn: () => T, success?: string): RunResult<T> => {
    try {
      const value = fn()
      if (success) toast.success(success)
      return { ok: true, value }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e))
      return { ok: false, value: undefined }
    }
  }, [])
}

export function useStudioLookups() {
  const templates = useStudio((s) => s.templates)
  const materials = useStudio((s) => s.materials)
  const projects = useStudio((s) => s.projects)
  return React.useMemo(
    () => ({
      template: new Map(templates.map((t) => [t.id, t])),
      material: new Map(materials.map((m) => [m.id, m])),
      project: new Map(projects.map((p) => [p.id, p])),
      materialStatus: new Map(materials.map((m) => [m.id, m.status] as const)),
    }),
    [templates, materials, projects],
  )
}
