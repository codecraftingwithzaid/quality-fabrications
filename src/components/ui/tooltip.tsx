import * as React from 'react'
import { Tooltip as TT } from 'radix-ui'

export const TooltipProvider = TT.Provider

export function Tooltip({ content, children, side = 'top', align = 'center', disabled }: { content: React.ReactNode; children: React.ReactNode; side?: 'top' | 'right' | 'bottom' | 'left'; align?: 'start' | 'center' | 'end'; disabled?: boolean }) {
  if (disabled) return <>{children}</>
  return (
    <TT.Root>
      <TT.Trigger asChild>{children}</TT.Trigger>
      <TT.Portal>
        <TT.Content
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={8}
          className="z-[60] max-w-64 rounded-md bg-graphite-900 px-2.5 py-1.5 text-xs leading-snug font-medium text-paper shadow-overlay data-[state=delayed-open]:animate-pop-in data-[state=closed]:animate-pop-out dark:bg-paper dark:text-graphite-900"
        >
          {content}
        </TT.Content>
      </TT.Portal>
    </TT.Root>
  )
}
