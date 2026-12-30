import * as React from 'react'
import { Label as LabelPrimitive } from 'radix-ui'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return <LabelPrimitive.Root data-slot="label" className={cn('flex items-center gap-1 text-[13px] leading-none font-semibold text-foreground select-none', className)} {...props} />
}

interface FieldProps {
  label?: React.ReactNode
  htmlFor?: string
  hint?: React.ReactNode
  error?: string
  required?: boolean
  optional?: boolean
  className?: string
  labelClassName?: string
  children: React.ReactNode
}

/**
 * Label + control + hint/error. The single child control receives `id`,
 * `aria-invalid` and `aria-describedby` so errors are announced.
 */
export function Field({ label, htmlFor, hint, error, required, optional, className, labelClassName, children }: FieldProps) {
  const autoId = React.useId()
  const id = htmlFor ?? autoId
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  const control = React.isValidElement<Record<string, unknown>>(children)
    ? React.cloneElement(children, {
        id: (children.props.id as string | undefined) ?? id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
        'aria-required': required || undefined,
      })
    : children

  return (
    <div data-slot="field" className={cn('grid gap-2', className)}>
      {label && (
        <Label htmlFor={id} className={labelClassName}>
          {label}
          {required && (
            <span className="text-primary" aria-hidden>
              *
            </span>
          )}
          {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
        </Label>
      )}
      {control}
      {hint && !error && (
        <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-xs leading-relaxed font-medium text-danger">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  )
}

export function FieldGroup({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('grid gap-5 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-10', className)}>
      <div className="grid content-start gap-1">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description && <p className="text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      <div className="grid min-w-0 gap-5">{children}</div>
    </section>
  )
}
