import * as React from 'react'
import { Checkbox as CB, Select as SE, Switch as SW, Tabs as TB, ToggleGroup as TG, Accordion as AC, Progress as PR, Separator as SP } from 'radix-ui'
import { Check, ChevronDown, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { controlBase } from './input'

/* Select */
export const Select = SE.Root
export const SelectGroup = SE.Group
export const SelectValue = SE.Value

export function SelectTrigger({ className, children, size = 'md', ...props }: React.ComponentProps<typeof SE.Trigger> & { size?: 'sm' | 'md' }) {
  return (
    <SE.Trigger className={cn(controlBase, 'flex items-center justify-between gap-2 px-3 text-left data-[placeholder]:text-subtle-foreground [&>span]:truncate', size === 'sm' ? 'h-8 text-[13px]' : 'h-9', className)} {...props}>
      {children}
      <SE.Icon asChild>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </SE.Icon>
    </SE.Trigger>
  )
}

export function SelectContent({ className, children, position = 'popper', ...props }: React.ComponentProps<typeof SE.Content>) {
  return (
    <SE.Portal>
      <SE.Content
        position={position}
        sideOffset={6}
        collisionPadding={12}
        className={cn(
          'relative z-50 max-h-[min(var(--radix-select-content-available-height),22rem)] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-overlay data-[state=open]:animate-pop-in data-[state=closed]:animate-pop-out',
          className,
        )}
        {...props}
      >
        <SE.Viewport className="thin-scrollbar p-1">{children}</SE.Viewport>
      </SE.Content>
    </SE.Portal>
  )
}

export function SelectItem({ className, children, ...props }: React.ComponentProps<typeof SE.Item>) {
  return (
    <SE.Item className={cn('relative flex w-full cursor-default items-center rounded-md py-2 pr-8 pl-2.5 text-[13px] font-medium outline-none select-none data-[disabled]:opacity-50 data-[highlighted]:bg-hover', className)} {...props}>
      <SE.ItemText>{children}</SE.ItemText>
      <SE.ItemIndicator className="absolute right-2.5 flex items-center">
        <Check className="size-4 text-primary" />
      </SE.ItemIndicator>
    </SE.Item>
  )
}

export function SelectLabel({ className, ...props }: React.ComponentProps<typeof SE.Label>) {
  return <SE.Label className={cn('eyebrow px-2.5 pt-2 pb-1 text-muted-foreground', className)} {...props} />
}

/* Checkbox */
export function Checkbox({ className, ...props }: React.ComponentProps<typeof CB.Root>) {
  return (
    <CB.Root
      className={cn(
        'peer grid size-[18px] shrink-0 place-items-center rounded-[4px] border border-border-strong bg-card transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/25 disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground',
        className,
      )}
      {...props}
    >
      <CB.Indicator>{props.checked === 'indeterminate' ? <Minus className="size-3.5" strokeWidth={3} /> : <Check className="size-3.5" strokeWidth={3} />}</CB.Indicator>
    </CB.Root>
  )
}

/* Switch */
export function Switch({ className, ...props }: React.ComponentProps<typeof SW.Root>) {
  return (
    <SW.Root
      className={cn(
        'peer inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent bg-border-strong transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50 data-[state=checked]:bg-primary',
        className,
      )}
      {...props}
    >
      <SW.Thumb className="pointer-events-none block size-4 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[var(--ease-brand)] data-[state=checked]:translate-x-[18px] dark:bg-paper dark:data-[state=checked]:bg-graphite-950" />
    </SW.Root>
  )
}

/* Tabs — underline style */
export const Tabs = TB.Root
export function TabsList({ className, ...props }: React.ComponentProps<typeof TB.List>) {
  return <TB.List className={cn('no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-border', className)} {...props} />
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TB.Trigger>) {
  return (
    <TB.Trigger
      className={cn(
        'relative -mb-px inline-flex h-10 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-[13px] font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/25 data-[state=active]:border-primary data-[state=active]:text-foreground [&_svg]:size-4',
        className,
      )}
      {...props}
    />
  )
}
export function TabsContent({ className, ...props }: React.ComponentProps<typeof TB.Content>) {
  return <TB.Content className={cn('outline-none', className)} {...props} />
}

/* Segmented control */
export function Segmented<T extends string>({
  value,
  onValueChange,
  options,
  className,
  size = 'md',
  ariaLabel,
}: {
  value: T
  onValueChange: (v: T) => void
  options: { value: T; label: React.ReactNode; icon?: React.ReactNode; title?: string }[]
  className?: string
  size?: 'sm' | 'md'
  ariaLabel: string
}) {
  return (
    <TG.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onValueChange(v as T)}
      aria-label={ariaLabel}
      className={cn('inline-flex items-center gap-0.5 rounded-md border border-border bg-muted p-0.5', className)}
    >
      {options.map((o) => (
        <TG.Item
          key={o.value}
          value={o.value}
          title={o.title}
          className={cn(
            'inline-flex items-center justify-center gap-1.5 rounded-[5px] px-2.5 font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/25 data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_2px_rgb(0_0_0/0.08)] dark:data-[state=on]:bg-selected [&_svg]:size-4',
            size === 'sm' ? 'h-7 text-xs' : 'h-8 text-[13px]',
          )}
        >
          {o.icon}
          {o.label}
        </TG.Item>
      ))}
    </TG.Root>
  )
}

/* Accordion */
export const Accordion = AC.Root
export function AccordionItem({ className, ...props }: React.ComponentProps<typeof AC.Item>) {
  return <AC.Item className={cn('border-b border-current/12', className)} {...props} />
}
export function AccordionTrigger({ className, children, ...props }: React.ComponentProps<typeof AC.Trigger>) {
  return (
    <AC.Header className="flex">
      <AC.Trigger className={cn('group flex flex-1 items-center justify-between gap-6 py-5 text-left font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/30', className)} {...props}>
        {children}
        <span aria-hidden className="relative grid size-8 shrink-0 place-items-center rounded-full border border-current/20 transition-transform duration-300 group-data-[state=open]:rotate-45">
          <span className="absolute h-px w-3 bg-current" />
          <span className="absolute h-3 w-px bg-current" />
        </span>
      </AC.Trigger>
    </AC.Header>
  )
}
export function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof AC.Content>) {
  return (
    <AC.Content className="overflow-hidden data-[state=closed]:animate-[accordion-up_220ms_var(--ease-swift)] data-[state=open]:animate-[accordion-down_280ms_var(--ease-brand)]" {...props}>
      <div className={cn('pb-6', className)}>{children}</div>
    </AC.Content>
  )
}

/* Progress */
export function Progress({ value, className, indicatorClassName, label }: { value: number; className?: string; indicatorClassName?: string; label?: string }) {
  return (
    <PR.Root value={value} aria-label={label} className={cn('relative h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}>
      <PR.Indicator className={cn('h-full rounded-full bg-primary transition-[width] duration-500 ease-[var(--ease-brand)]', indicatorClassName)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </PR.Root>
  )
}

export function Separator({ className, orientation = 'horizontal', ...props }: React.ComponentProps<typeof SP.Root>) {
  return <SP.Root orientation={orientation} className={cn('shrink-0 bg-border', orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px', className)} {...props} />
}
