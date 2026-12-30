import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import type { StatusMeta, Tone } from '@/lib/status'

export const badgeVariants = cva('inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-sm font-semibold whitespace-nowrap [&_svg]:size-3', {
  variants: {
    tone: {
      neutral: 'bg-neutral-soft text-foreground',
      muted: 'bg-neutral-soft text-muted-foreground',
      accent: 'bg-primary-soft text-primary-soft-foreground',
      info: 'bg-info-soft text-info',
      success: 'bg-success-soft text-success',
      warning: 'bg-warning-soft text-warning',
      danger: 'bg-danger-soft text-danger',
    },
    size: {
      sm: 'h-5 px-1.5 text-[11px]',
      md: 'h-6 px-2 text-xs',
    },
    outline: { true: 'bg-transparent ring-1 ring-inset ring-current/25' },
  },
  defaultVariants: { tone: 'neutral', size: 'md' },
})

const dotColor: Record<Tone, string> = {
  neutral: 'bg-foreground/60',
  muted: 'bg-muted-foreground/70',
  accent: 'bg-primary',
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
}

export interface BadgeProps extends React.ComponentProps<'span'>, VariantProps<typeof badgeVariants> {
  dot?: boolean
}

export function Badge({ className, tone, size, outline, dot, children, ...props }: BadgeProps) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ tone, size, outline }), className)} {...props}>
      {dot && <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', dotColor[tone ?? 'neutral'])} />}
      <span className="truncate">{children}</span>
    </span>
  )
}

export function StatusBadge({ meta, size, className }: { meta: StatusMeta; size?: 'sm' | 'md'; className?: string }) {
  return (
    <Badge tone={meta.tone} size={size} dot className={className} title={meta.hint}>
      {meta.label}
    </Badge>
  )
}
