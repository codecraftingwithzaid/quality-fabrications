import * as React from 'react'
import { Dialog as D, AlertDialog as AD } from 'radix-ui'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, buttonVariants } from './button'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close

const overlay = 'fixed inset-0 z-50 bg-graphite-950/55 backdrop-blur-[2px] data-[state=open]:animate-overlay-in data-[state=closed]:animate-overlay-out'

export function DialogContent({
  className,
  children,
  size = 'md',
  hideClose,
  ...props
}: React.ComponentProps<typeof D.Content> & { size?: 'sm' | 'md' | 'lg' | 'xl' | 'full'; hideClose?: boolean }) {
  const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl', full: 'max-w-[min(1200px,calc(100vw-2rem))]' }
  return (
    <D.Portal>
      <D.Overlay className={overlay} />
      <D.Content
        className={cn(
          'fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-1.5rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-overlay outline-none data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out',
          sizes[size],
          className,
        )}
        {...props}
      >
        {children}
        {!hideClose && (
          <D.Close className={cn(buttonVariants({ variant: 'subtle', size: 'icon-sm' }), 'absolute top-3 right-3')} aria-label="Close">
            <X />
          </D.Close>
        )}
      </D.Content>
    </D.Portal>
  )
}

export function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('grid gap-1.5 border-b border-border px-5 pt-5 pb-4 pr-12', className)} {...props} />
}
export function DialogBody({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('thin-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-5', className)} {...props} />
}
export function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('flex flex-col-reverse gap-2 border-t border-border bg-muted/50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end', className)} {...props} />
}
export function DialogTitle({ className, ...props }: React.ComponentProps<typeof D.Title>) {
  return <D.Title className={cn('font-display text-lg leading-tight font-semibold tracking-tight', className)} {...props} />
}
export function DialogDescription({ className, ...props }: React.ComponentProps<typeof D.Description>) {
  return <D.Description className={cn('text-sm leading-relaxed text-muted-foreground', className)} {...props} />
}

/* Confirmation for destructive or irreversible actions */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'danger',
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: React.ReactNode
  confirmLabel?: string
  tone?: 'danger' | 'primary'
  onConfirm: () => void
}) {
  return (
    <AD.Root open={open} onOpenChange={onOpenChange}>
      <AD.Portal>
        <AD.Overlay className={overlay} />
        <AD.Content className="fixed top-1/2 left-1/2 z-50 grid w-[calc(100vw-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl border border-border bg-popover p-5 shadow-overlay data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out">
          <div className="grid gap-1.5">
            <AD.Title className="font-display text-lg font-semibold tracking-tight">{title}</AD.Title>
            <AD.Description className="text-sm leading-relaxed text-muted-foreground">{description}</AD.Description>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AD.Cancel asChild>
              <Button variant="outline">Cancel</Button>
            </AD.Cancel>
            <AD.Action asChild>
              <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm}>
                {confirmLabel}
              </Button>
            </AD.Action>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  )
}

/* Side drawer built on Dialog */
export const Sheet = D.Root
export const SheetTrigger = D.Trigger
export const SheetClose = D.Close

export function SheetContent({
  side = 'right',
  className,
  children,
  hideClose,
  ...props
}: React.ComponentProps<typeof D.Content> & { side?: 'right' | 'left' | 'bottom'; hideClose?: boolean }) {
  const sides = {
    right: 'inset-y-0 right-0 h-dvh w-[min(100vw,30rem)] border-l data-[state=open]:animate-sheet-right-in data-[state=closed]:animate-sheet-right-out',
    left: 'inset-y-0 left-0 h-dvh w-[min(86vw,19rem)] border-r data-[state=open]:animate-sheet-left-in data-[state=closed]:animate-sheet-left-out',
    bottom: 'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-xl border-t data-[state=open]:animate-sheet-bottom-in data-[state=closed]:animate-sheet-bottom-out',
  }
  return (
    <D.Portal>
      <D.Overlay className={overlay} />
      <D.Content className={cn('fixed z-50 flex flex-col border-border bg-popover text-popover-foreground shadow-overlay outline-none', sides[side], className)} {...props}>
        {children}
        {!hideClose && (
          <D.Close className={cn(buttonVariants({ variant: 'subtle', size: 'icon-sm' }), 'absolute top-3.5 right-3.5')} aria-label="Close">
            <X />
          </D.Close>
        )}
      </D.Content>
    </D.Portal>
  )
}
