import * as React from 'react'
import { cn } from '@/lib/utils'

export const controlBase =
  'w-full min-w-0 rounded-md border border-input bg-card text-sm text-foreground shadow-card transition-[border-color,box-shadow] outline-none placeholder:text-subtle-foreground hover:border-border-strong focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-danger aria-invalid:ring-danger/15 aria-invalid:focus-visible:ring-3'

export function Input({ className, type = 'text', ...props }: React.ComponentProps<'input'>) {
  return <input type={type} data-slot="input" className={cn(controlBase, 'h-9 px-3 file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium', className)} {...props} />
}

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea data-slot="textarea" className={cn(controlBase, 'min-h-24 resize-y px-3 py-2 leading-relaxed', className)} {...props} />
}

/** Native select — best on touch devices and inside forms. */
export function NativeSelect({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select data-slot="native-select" className={cn(controlBase, 'h-9 appearance-none py-0 pr-9 pl-3', className)} {...props}>
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="m4 6 4 4 4-4" />
      </svg>
    </div>
  )
}

export function InputGroup({ className, prefix, suffix, children }: { className?: string; prefix?: React.ReactNode; suffix?: React.ReactNode; children: React.ReactElement<{ className?: string }> }) {
  return (
    <div className={cn('relative flex items-center', className)}>
      {prefix && <span className="pointer-events-none absolute left-3 flex items-center text-muted-foreground [&_svg]:size-4">{prefix}</span>}
      {React.cloneElement(children, { className: cn(children.props.className, prefix && 'pl-9', suffix && 'pr-10') })}
      {suffix && <span className="absolute right-2.5 flex items-center text-muted-foreground [&_svg]:size-4">{suffix}</span>}
    </div>
  )
}
