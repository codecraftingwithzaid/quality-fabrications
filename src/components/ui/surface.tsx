import * as React from 'react'
import { Command as Cmdk } from 'cmdk'
import { Search } from 'lucide-react'
import { cn, initials } from '@/lib/utils'

/* Card */
export function Card({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card" className={cn('min-w-0 rounded-lg border border-border bg-card text-card-foreground shadow-card', className)} {...props} />
}
export function CardHeader({ className, title, description, action, eyebrow }: { className?: string; title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; eyebrow?: React.ReactNode }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-4.5 pb-3', className)}>
      <div className="grid min-w-0 gap-1">
        {eyebrow && <span className="eyebrow text-muted-foreground">{eyebrow}</span>}
        <h2 className="text-[15px] leading-snug font-semibold tracking-tight">{title}</h2>
        {description && <p className="text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  )
}
export function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('px-5 pb-5', className)} {...props} />
}
export function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('flex items-center gap-2 border-t border-border px-5 py-3', className)} {...props} />
}

/* Table */
export function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div className="thin-scrollbar relative w-full overflow-x-auto">
      <table className={cn('w-full caption-bottom border-collapse text-[13.5px]', className)} {...props} />
    </div>
  )
}
export function THead({ className, ...props }: React.ComponentProps<'thead'>) {
  return <thead className={cn('border-y border-border bg-muted/70 [&_th]:eyebrow [&_th]:text-[10.5px] [&_th]:text-muted-foreground', className)} {...props} />
}
export function TBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return <tbody className={cn('[&_tr:last-child]:border-0', className)} {...props} />
}
export function TR({ className, ...props }: React.ComponentProps<'tr'>) {
  return <tr className={cn('border-b border-border transition-colors data-[clickable=true]:cursor-pointer data-[clickable=true]:hover:bg-hover/60', className)} {...props} />
}
export function TH({ className, ...props }: React.ComponentProps<'th'>) {
  return <th className={cn('h-9 px-4 text-left align-middle font-medium whitespace-nowrap first:pl-5 last:pr-5', className)} {...props} />
}
export function TD({ className, ...props }: React.ComponentProps<'td'>) {
  return <td className={cn('px-4 py-3 align-middle first:pl-5 last:pr-5', className)} {...props} />
}

/* Avatar — initials on a deterministic neutral/copper tint */
const avatarTones = ['bg-[#e9ddd2] text-[#7a3a12]', 'bg-[#dde3e8] text-[#2f4559]', 'bg-[#e4e1d6] text-[#4d4733]', 'bg-[#dfe6de] text-[#2e5137]', 'bg-[#e6dde2] text-[#5c3349]', 'bg-[#e0dcd6] text-[#3e3a35]']
const avatarTonesDark = ['dark:bg-[#3a2619] dark:text-[#f0b48a]', 'dark:bg-[#1f2a35] dark:text-[#a9c3dc]', 'dark:bg-[#2e2b20] dark:text-[#d7cba1]', 'dark:bg-[#1f2d23] dark:text-[#a6d1b2]', 'dark:bg-[#33212b] dark:text-[#e0b1c8]', 'dark:bg-[#2a2724] dark:text-[#d6cfc6]']
export function Avatar({ name, size = 'md', className }: { name: string; size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string }) {
  const idx = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % avatarTones.length
  const sizes = { xs: 'size-6 text-[10px]', sm: 'size-7 text-[11px]', md: 'size-8 text-xs', lg: 'size-11 text-sm' }
  return (
    <span aria-hidden className={cn('inline-grid shrink-0 place-items-center rounded-full font-display font-semibold tracking-wide', sizes[size], avatarTones[idx], avatarTonesDark[idx], className)}>
      {initials(name)}
    </span>
  )
}

/* Skeleton */
export function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return <div aria-hidden className={cn('skeleton rounded-md', className)} {...props} />
}

/* Empty state */
export function EmptyState({ icon, title, description, action, className }: { icon?: React.ReactNode; title: string; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('relative grid place-items-center overflow-hidden px-6 py-14 text-center', className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_65%)]" />
      <div className="relative grid max-w-sm justify-items-center gap-3">
        {icon && <span className="grid size-11 place-items-center rounded-lg border border-border bg-card text-muted-foreground shadow-card [&_svg]:size-5">{icon}</span>}
        <h3 className="text-[15px] font-semibold">{title}</h3>
        {description && <p className="text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
        {action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
      </div>
    </div>
  )
}

export function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
  return <kbd className={cn('inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-muted px-1 font-sans text-[11px] font-semibold text-muted-foreground', className)} {...props} />
}

/* Command (cmdk) */
export function Command({ className, ...props }: React.ComponentProps<typeof Cmdk>) {
  return <Cmdk className={cn('flex h-full w-full flex-col overflow-hidden bg-popover text-popover-foreground', className)} {...props} />
}
export function CommandInput({ className, ...props }: React.ComponentProps<typeof Cmdk.Input>) {
  return (
    <div className="flex items-center gap-2.5 border-b border-border px-4">
      <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <Cmdk.Input className={cn('h-12 w-full bg-transparent text-[15px] outline-none placeholder:text-subtle-foreground', className)} {...props} />
    </div>
  )
}
export function CommandList({ className, ...props }: React.ComponentProps<typeof Cmdk.List>) {
  return <Cmdk.List className={cn('thin-scrollbar max-h-[min(60dvh,26rem)] overflow-y-auto p-2', className)} {...props} />
}
export function CommandEmpty(props: React.ComponentProps<typeof Cmdk.Empty>) {
  return <Cmdk.Empty className="py-10 text-center text-sm text-muted-foreground" {...props} />
}
export function CommandGroup({ className, ...props }: React.ComponentProps<typeof Cmdk.Group>) {
  return <Cmdk.Group className={cn('[&_[cmdk-group-heading]]:eyebrow mb-1 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-muted-foreground', className)} {...props} />
}
export function CommandItem({ className, ...props }: React.ComponentProps<typeof Cmdk.Item>) {
  return (
    <Cmdk.Item
      className={cn('flex cursor-default items-center gap-3 rounded-md px-2.5 py-2 text-[13.5px] outline-none select-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-hover [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground', className)}
      {...props}
    />
  )
}
