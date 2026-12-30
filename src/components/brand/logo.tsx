import { cn } from '@/lib/utils'

/** Monogram: a cut-plate square (chamfered corner) carrying a stroked QF. */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('shrink-0', className)} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path d="M16 0H64V64H0V16Z" fill="#B4541C" />
      <g fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="square" strokeLinejoin="miter">
        <path d="M13 20H29V44H13Z" />
        <path d="M24 39L31 46" />
        <path d="M39 44V20H52M39 32H48" />
      </g>
    </svg>
  )
}

/**
 * Temporary typographic identity until the final logo is supplied.
 * `tone` sets the wordmark colour for the background it sits on.
 */
export function Logo({ tone = 'dark', className, markClassName, compact }: { tone?: 'dark' | 'light' | 'current'; className?: string; markClassName?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-3', tone === 'light' && 'text-paper', tone === 'dark' && 'text-ink', className)}>
      <LogoMark className={cn('size-9', markClassName)} />
      {!compact && (
        <span className="flex flex-col font-display leading-none uppercase">
          <span className="text-[15px] font-semibold tracking-[0.2em]">Quality</span>
          <span className="mt-[5px] text-[9px] font-medium tracking-[0.335em] opacity-65">Fabrications</span>
        </span>
      )}
      <span className="sr-only">Quality Fabrications</span>
    </span>
  )
}
