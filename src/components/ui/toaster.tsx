import type * as React from 'react'
import { Toaster as Sonner } from 'sonner'

export function Toaster({ theme = 'light' }: { theme?: 'light' | 'dark' }) {
  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      closeButton
      offset={16}
      mobileOffset={12}
      toastOptions={{ classNames: { toast: 'font-sans! rounded-lg! shadow-overlay!', title: 'font-semibold!', description: 'text-muted-foreground!' } }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--success-bg': 'var(--popover)',
          '--success-text': 'var(--popover-foreground)',
          '--success-border': 'var(--border)',
          '--error-bg': 'var(--popover)',
          '--error-text': 'var(--danger)',
          '--error-border': 'var(--border)',
        } as React.CSSProperties
      }
    />
  )
}
