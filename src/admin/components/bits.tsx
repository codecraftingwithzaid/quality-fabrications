import * as React from 'react'
import { Link } from 'react-router'
import { ArrowDownRight, ArrowUpRight, ChevronLeft, CircleHelp, FlaskConical, Minus } from 'lucide-react'
import type { Activity, TeamMember } from '@/data/types'
import { Avatar } from '@/components/ui/surface'
import { Tooltip } from '@/components/ui/menu'
import { diffDays, formatDate, relativeDay, relativeTime, todayKey } from '@/lib/dates'
import { cn, formatINR, formatINRCompact } from '@/lib/utils'

export function PageHeader({ title, description, actions, back, meta, className }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; back?: { to: string; label: string }; meta?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-end md:justify-between', className)}>
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-3 inline-flex items-center gap-1 text-[13px] font-semibold text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-4" /> {back.label}
          </Link>
        )}
        <h1 className="font-display text-[26px] leading-tight font-semibold tracking-[-0.02em] sm:text-[30px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
        {meta && <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 md:justify-end">{actions}</div>}
    </div>
  )
}

export function InfoTip({ children, label = 'More information' }: { children: React.ReactNode; label?: string }) {
  return (
    <Tooltip content={children}>
      <button type="button" className="inline-grid size-4 place-items-center rounded-full text-subtle-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40" aria-label={label}>
        <CircleHelp className="size-3.5" />
      </button>
    </Tooltip>
  )
}

export function Delta({ value, inverse, suffix = '%', className }: { value: number | null; inverse?: boolean; suffix?: string; className?: string }) {
  if (value === null || !Number.isFinite(value)) return <span className={cn('inline-flex items-center gap-0.5 text-xs font-semibold text-subtle-foreground', className)}>—</span>
  const flat = Math.abs(value) < 0.5
  const good = inverse ? value < 0 : value > 0
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums', flat ? 'text-muted-foreground' : good ? 'text-success' : 'text-danger', className)}>
      <Icon className="size-3.5" strokeWidth={2.25} aria-hidden />
      {flat ? 'Flat' : `${Math.abs(value).toFixed(value >= 100 ? 0 : 1)}${suffix}`}
    </span>
  )
}

export function pctChange(curr: number, prev: number) {
  if (prev === 0) return curr === 0 ? 0 : null
  return ((curr - prev) / prev) * 100
}

export function KpiCard({ label, value, hint, delta, deltaInverse, sub, icon, href, accent }: { label: string; value: React.ReactNode; hint: string; delta?: number | null; deltaInverse?: boolean; sub?: React.ReactNode; icon?: React.ReactNode; href?: string; accent?: boolean }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[12px] leading-tight font-semibold text-muted-foreground sm:text-[12.5px]">
          {label}
          <InfoTip label={`About ${label}`}>{hint}</InfoTip>
        </span>
        {icon && <span className={cn('hidden size-7 shrink-0 place-items-center rounded-md sm:grid [&_svg]:size-4', accent ? 'bg-primary-soft text-primary-soft-foreground' : 'bg-muted text-muted-foreground')}>{icon}</span>}
      </div>
      <p className="mt-3 truncate font-display text-[22px] leading-none font-semibold tracking-[-0.02em] tabular-nums sm:text-[28px]">{value}</p>
      <div className="mt-3 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        {delta !== undefined && <Delta value={delta} inverse={deltaInverse} />}
        {sub}
      </div>
    </>
  )
  const cls = 'group relative block min-w-0 rounded-lg border border-border bg-card p-3.5 shadow-card transition-colors sm:p-5'
  return href ? (
    <Link to={href} className={cn(cls, 'hover:border-border-strong')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export function Money({ value, compact, className, muted }: { value: number; compact?: boolean; className?: string; muted?: boolean }) {
  return <span className={cn('tabular-nums', muted && 'text-muted-foreground', className)}>{compact ? formatINRCompact(value) : formatINR(value)}</span>
}

export function MemberChip({ member, size = 'xs', showName = true, className }: { member?: TeamMember; size?: 'xs' | 'sm'; showName?: boolean; className?: string }) {
  if (!member) return <span className={cn('text-[13px] text-subtle-foreground', className)}>Unassigned</span>
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2', className)} title={member.name}>
      <Avatar name={member.name} size={size} />
      {showName && <span className="truncate text-[13px] font-medium">{member.name.split(' ')[0]}</span>}
    </span>
  )
}

export function DueText({ date, done }: { date?: string; done?: boolean }) {
  if (!date) return <span className="text-subtle-foreground">—</span>
  const d = diffDays(date, todayKey())
  const tone = done ? 'text-muted-foreground' : d < 0 ? 'text-danger font-semibold' : d === 0 ? 'text-warning font-semibold' : 'text-foreground'
  return (
    <span className={cn('whitespace-nowrap tabular-nums', tone)} title={formatDate(date, 'long')}>
      {relativeDay(date)}
    </span>
  )
}

export function DemoNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start gap-3 rounded-lg border border-dashed border-border-strong bg-muted/60 px-4 py-3 text-[13px] leading-relaxed text-muted-foreground', className)} role="note">
      <FlaskConical className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <div>{children}</div>
    </div>
  )
}

export function Timeline({ items, members, empty = 'No activity yet.' }: { items: Activity[]; members: Map<string, TeamMember>; empty?: string }) {
  if (items.length === 0) return <p className="py-6 text-center text-[13px] text-muted-foreground">{empty}</p>
  return (
    <ol className="relative grid gap-0">
      {items.map((a, i) => {
        const m = a.actorId ? members.get(a.actorId) : undefined
        return (
          <li key={a.id} className="relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3 pb-4 last:pb-0">
            {i < items.length - 1 && <span aria-hidden className="absolute top-7 bottom-0 left-[13px] w-px bg-border" />}
            <span className="relative z-10 mt-0.5">{m ? <Avatar name={m.name} size="xs" className="ring-4 ring-card" /> : <span className="mt-1.5 ml-2 block size-2.5 rounded-full bg-primary ring-4 ring-card" />}</span>
            <div className="min-w-0">
              <p className="text-[13px] leading-snug">
                {a.link ? (
                  <Link to={a.link} className="hover:underline">
                    {a.message}
                  </Link>
                ) : (
                  a.message
                )}
              </p>
              <p className="mt-0.5 text-[11.5px] text-subtle-foreground">
                {m ? `${m.name} · ` : ''}
                {relativeTime(a.at)}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function StatLine({ label, value, className }: { label: React.ReactNode; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4 py-2 text-[13px]', className)}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

