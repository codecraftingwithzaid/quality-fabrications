/** Shared pieces of the template library UI: previews, badges, favourites and the parameter form. */
import * as React from 'react'
import { Heart, Info, PencilRuler, Star, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented, Switch } from '@/components/ui/controls'
import { Field } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/input'
import { useCurrentUser } from '@/admin/lib/session'
import { cn } from '@/lib/utils'
import { useFavourites } from '../library'
import type { DisplayUnit, ParamValue } from '../model/types'
import { modelFromTemplate } from '../project-factory'
import { useStudio } from '../store/studio-store'
import { STARTING_POINT_NOTICE, fmtParam, isVisible } from '../templates'
import type { DrawingTemplate, TemplateParameter, TemplateScale, TemplateSupport } from '../types'
import { NumberInput, ParamRow } from './fields'
import { ModelPreview, TEMPLATE_CATEGORY_META } from './ui'

export const SUPPORT_META: Record<TemplateSupport, { label: string; tone: 'success' | 'warning' | 'muted'; description: string }> = {
  functional: { label: 'Functional', tone: 'success', description: 'Generates a complete parametric model in 2D and 3D from its parameters.' },
  partial: { label: 'Partial', tone: 'warning', description: 'Generates a parametric model, but leaves out the parts named in its support note.' },
  catalogue: { label: 'Catalogue only', tone: 'muted', description: 'Listed with documentation only. No design can be generated from it yet.' },
}
export const SCALE_LABELS: Record<TemplateScale, string> = { component: 'Component (under 2.5 m)', small: 'Small (2.5 to 10 m)', medium: 'Medium (10 to 40 m)', large: 'Large (40 m and over)' }
export const SCALE_SHORT: Record<TemplateScale, string> = { component: 'Component', small: 'Small', medium: 'Medium', large: 'Large' }

const PREVIEW_SETTINGS = { defaultUnits: 'mm', defaultScale: 100, defaultSheetSize: 'A3' } as const
/** Cache key for previews: a template version (and configuration) always looks the same. */
export const templateCacheKey = (t: DrawingTemplate, configurationId = '') => `tpl:${t.id}@${t.version}:${t.updatedAt}:${configurationId}`
/** The design a template creates by default (or with a configuration), for previews and specs. */
export const templateModel = (t: DrawingTemplate, configurationId?: string) => modelFromTemplate(t, PREVIEW_SETTINGS, { configurationId })

export function SupportBadge({ template, size = 'sm', className }: { template: Pick<DrawingTemplate, 'support' | 'supportNote'>; size?: 'sm' | 'md'; className?: string }) {
  const m = SUPPORT_META[template.support]
  return (
    <Badge size={size} tone={m.tone} className={className} title={template.supportNote ?? m.description}>
      {m.label}
    </Badge>
  )
}

export function FeaturedBadge({ className }: { className?: string }) {
  return (
    <Badge size="sm" tone="accent" className={className}>
      <Star className="inline-block align-[-2px]" aria-hidden /> Featured
    </Badge>
  )
}

/** A template that starts with nothing to generate (a blank canvas). */
export const isBlankTemplate = (t: Pick<DrawingTemplate, 'params' | 'elements' | 'support'>) => t.support !== 'catalogue' && !t.params && !t.elements.length

/** Preview of the default design. Catalogue-only templates have no design, so they say so instead. */
export function TemplateThumb({ template, configurationId, view = 'iso', detail = 'low', className, label }: { template: DrawingTemplate; configurationId?: string; view?: React.ComponentProps<typeof ModelPreview>['view']; detail?: 'low' | 'full'; className?: string; label?: string }) {
  const build = React.useCallback(() => templateModel(template, configurationId), [template, configurationId])
  if (template.support === 'catalogue') {
    const Icon = TEMPLATE_CATEGORY_META[template.category].icon
    return (
      <div className={cn('grid h-full w-full place-items-center text-center', className)} role="img" aria-label={`${template.name}: catalogue only, no generated design`}>
        <div className="grid max-w-[17rem] justify-items-center gap-1.5 text-muted-foreground">
          <Icon className="size-7" aria-hidden />
          <p className="text-[12.5px] font-semibold text-foreground">Catalogue only</p>
          <p className="text-[11.5px] leading-snug">No design is generated yet. The details page explains what is missing.</p>
        </div>
      </div>
    )
  }
  if (isBlankTemplate(template))
    return (
      <div className={cn('grid h-full w-full place-items-center text-center', className)} role="img" aria-label={`${template.name}: starts as an empty drawing`}>
        <div className="grid max-w-[17rem] justify-items-center gap-1.5 text-muted-foreground">
          <PencilRuler className="size-7" aria-hidden />
          <p className="text-[12.5px] font-semibold text-foreground">Blank canvas</p>
          <p className="text-[11.5px] leading-snug">Starts empty. Draw members, solids and components in the editor.</p>
        </div>
      </div>
    )
  return <ModelPreview model={build} cacheKey={templateCacheKey(template, configurationId)} view={view} detail={detail} className={className} label={label ?? `${template.name} preview`} />
}

export function FavouriteButton({ template, className, size = 'icon-sm' }: { template: Pick<DrawingTemplate, 'id' | 'name'>; className?: string; size?: 'icon-sm' | 'icon-xs' | 'icon' }) {
  const user = useCurrentUser()
  const favourites = useFavourites(user.id)
  const on = favourites.has(template.id)
  const label = on ? `Remove ${template.name} from favourites` : `Add ${template.name} to favourites`
  return (
    <Button type="button" variant="ghost" size={size} aria-pressed={on} aria-label={label} title={label} onClick={() => useStudio.getState().toggleFavourite(template.id, user.id)} className={cn(on ? 'text-danger hover:text-danger' : 'text-muted-foreground', className)}>
      <Heart className={cn(on && 'fill-current')} aria-hidden />
    </Button>
  )
}

/** The standing "design starting point" notice (never removed, never reworded as a safety claim). */
export function StartingPointNotice({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <p className={cn('flex items-start gap-2 rounded-md border border-warning/30 bg-warning-soft/50 px-3 py-2 text-warning', compact ? 'text-[12px] leading-snug' : 'text-[13px] leading-relaxed', className)}>
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{STARTING_POINT_NOTICE}</span>
    </p>
  )
}

/* -------------------------------------------------------- Parameter form */
const NUMERIC = new Set<TemplateParameter['kind']>(['length', 'angle', 'count', 'number'])
/** "Prepared for" range text, and whether the value is outside it. */
function rangeInfo(p: TemplateParameter, value: ParamValue | undefined, unit?: DisplayUnit): { text: string; out: boolean } | null {
  if (!p.range || !NUMERIC.has(p.kind)) return p.help ? { text: p.help, out: false } : null
  const shown = { ...p, unit: unit === 'm' ? ('m' as const) : unit === 'mm' ? ('mm' as const) : p.unit }
  const text = `Prepared for ${fmtParam(shown, p.range[0])} to ${fmtParam(shown, p.range[1])}`
  const out = typeof value === 'number' && (value < p.range[0] - 1e-9 || value > p.range[1] + 1e-9)
  return { text: out ? `${text}. This value is outside it and will be flagged for review.` : p.help ? `${text}. ${p.help}` : text, out }
}

function ParamControl({ p, value, onChange, disabled, id, compact, lengthUnit, 'aria-describedby': describedBy }: { p: TemplateParameter; value: ParamValue | undefined; onChange: (v: ParamValue) => void; disabled?: boolean; id?: string; compact?: boolean; lengthUnit?: DisplayUnit; 'aria-describedby'?: string }) {
  const size = compact ? 'sm' : 'md'
  const num = { id, size, disabled, 'aria-describedby': describedBy, value: Number(value ?? 0), min: p.limit?.[0], max: p.limit?.[1], onCommit: onChange } as const
  switch (p.kind) {
    case 'length':
      return <NumberInput {...num} unit={lengthUnit ?? p.unit ?? 'mm'} step={p.step} />
    case 'angle':
      return <NumberInput {...num} unit="°" step={p.step ?? 0.5} />
    case 'count':
      return <NumberInput {...num} unit="" integer step={1} />
    case 'number':
      return <NumberInput {...num} unit="" step={p.step} />
    case 'boolean':
      return <Switch id={id} checked={!!value} onCheckedChange={onChange} disabled={disabled} aria-label={p.label} />
    case 'choice': {
      const options = p.options ?? []
      if (!compact && options.length <= 4 && options.every((o) => o.label.length <= 14))
        return <Segmented ariaLabel={p.label} value={String(value ?? '')} onValueChange={onChange} options={options} className="flex-wrap justify-self-start" />
      return (
        <NativeSelect id={id} aria-describedby={describedBy} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={compact ? 'h-8 text-[12.5px]' : undefined}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
      )
    }
  }
}

/**
 * Inputs for a template's parameters, grouped as the template defines them. Hard limits are
 * enforced by the inputs; values outside the prepared-for range are allowed and flagged.
 */
export function ParameterForm({ parameters, values, onChange, disabled, layout = 'form', lengthUnit }: { parameters: TemplateParameter[]; values: Record<string, ParamValue>; onChange: (key: string, value: ParamValue) => void; disabled?: boolean; layout?: 'form' | 'panel'; lengthUnit?: DisplayUnit }) {
  const visible = parameters.filter((p) => isVisible(p, values))
  const groups = [...new Set(visible.map((p) => p.group))]
  if (!visible.length) return <p className="text-[13px] text-muted-foreground">This template has no parameters. Everything stays editable in the editor.</p>
  if (layout === 'panel')
    return (
      <div className="grid gap-3">
        {groups.map((g) => (
          <div key={g} className="grid gap-2">
            {groups.length > 1 && <p className="text-[11px] font-semibold tracking-wide text-subtle-foreground uppercase">{g}</p>}
            {visible
              .filter((p) => p.group === g)
              .map((p) =>
                p.kind === 'boolean' ? (
                  <label key={p.key} className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-muted-foreground">
                    {p.label}
                    <ParamControl p={p} value={values[p.key]} onChange={(v) => onChange(p.key, v)} disabled={disabled} compact />
                  </label>
                ) : (
                  <PanelRow key={p.key} p={p} info={rangeInfo(p, values[p.key], lengthUnit)}>
                    <ParamControl p={p} value={values[p.key]} onChange={(v) => onChange(p.key, v)} disabled={disabled} compact lengthUnit={lengthUnit} />
                  </PanelRow>
                ),
              )}
          </div>
        ))}
      </div>
    )
  return (
    <div className="grid gap-5">
      {groups.map((g) => (
        <fieldset key={g} className="grid gap-4">
          {groups.length > 1 && <legend className="mb-1 text-[11.5px] font-semibold tracking-wide text-muted-foreground uppercase">{g}</legend>}
          <div className="grid gap-4 sm:grid-cols-2">
            {visible
              .filter((p) => p.group === g)
              .map((p) =>
                p.kind === 'boolean' ? (
                  <label key={p.key} className="flex items-center justify-between gap-3 self-end rounded-md border border-border px-3 py-2 text-[13px] font-semibold">
                    {p.label}
                    <ParamControl p={p} value={values[p.key]} onChange={(v) => onChange(p.key, v)} disabled={disabled} />
                  </label>
                ) : (
                  <Field key={p.key} label={p.label} hint={hintNode(rangeInfo(p, values[p.key], lengthUnit))} className={p.kind === 'choice' && (p.options?.length ?? 0) > 2 ? 'sm:col-span-2' : undefined}>
                    <ParamControl p={p} value={values[p.key]} onChange={(v) => onChange(p.key, v)} disabled={disabled} lengthUnit={lengthUnit} />
                  </Field>
                ),
              )}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

const hintNode = (info: { text: string; out: boolean } | null) => (info ? info.out ? <span className="font-medium text-warning">{info.text}</span> : info.text : undefined)
function PanelRow({ p, info, children }: { p: TemplateParameter; info: { text: string; out: boolean } | null; children: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      <ParamRow label={p.label} hint={info?.text}>
        {children}
      </ParamRow>
      {info?.out && <p className="text-[11.5px] leading-snug font-medium text-warning">Outside the prepared-for range: flagged for review.</p>}
    </div>
  )
}

/** Small "i" note under a heading explaining where a value comes from. */
export function SourceNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-[12px] leading-snug text-muted-foreground">
      <Info className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  )
}
