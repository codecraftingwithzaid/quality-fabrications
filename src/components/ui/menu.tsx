import * as React from 'react'
import { DropdownMenu as DM, Popover as PO } from 'radix-ui'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

const floating = 'z-50 rounded-lg border border-border bg-popover text-popover-foreground shadow-overlay outline-none data-[state=open]:animate-pop-in data-[state=closed]:animate-pop-out'

/* Dropdown menu */
export const DropdownMenu = DM.Root
export const DropdownMenuTrigger = DM.Trigger
export const DropdownMenuGroup = DM.Group
export const DropdownMenuRadioGroup = DM.RadioGroup

export function DropdownMenuContent({ className, sideOffset = 6, align = 'end', ...props }: React.ComponentProps<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content sideOffset={sideOffset} align={align} collisionPadding={12} className={cn(floating, 'min-w-48 p-1', className)} {...props} />
    </DM.Portal>
  )
}

const item =
  'relative flex cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-hover [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground'

export function DropdownMenuItem({ className, tone, ...props }: React.ComponentProps<typeof DM.Item> & { tone?: 'danger' }) {
  return <DM.Item className={cn(item, tone === 'danger' && 'text-danger [&_svg]:text-danger', className)} {...props} />
}

export function DropdownMenuRadioItem({ className, children, ...props }: React.ComponentProps<typeof DM.RadioItem>) {
  return (
    <DM.RadioItem className={cn(item, 'pr-8', className)} {...props}>
      {children}
      <DM.ItemIndicator className="absolute right-2.5">
        <Check className="text-primary!" />
      </DM.ItemIndicator>
    </DM.RadioItem>
  )
}

export function DropdownMenuLabel({ className, ...props }: React.ComponentProps<typeof DM.Label>) {
  return <DM.Label className={cn('eyebrow px-2.5 pt-2 pb-1.5 text-muted-foreground', className)} {...props} />
}

export function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<typeof DM.Separator>) {
  return <DM.Separator className={cn('-mx-1 my-1 h-px bg-border', className)} {...props} />
}

/* Popover */
export const Popover = PO.Root
export const PopoverTrigger = PO.Trigger
export const PopoverClose = PO.Close
export const PopoverAnchor = PO.Anchor

export function PopoverContent({ className, sideOffset = 8, align = 'center', ...props }: React.ComponentProps<typeof PO.Content>) {
  return (
    <PO.Portal>
      <PO.Content sideOffset={sideOffset} align={align} collisionPadding={12} className={cn(floating, 'w-72 p-4', className)} {...props} />
    </PO.Portal>
  )
}

export { Tooltip, TooltipProvider } from './tooltip'
