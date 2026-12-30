import * as React from 'react'
import { Link, type LinkProps } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'

type PlateTone = 'copper' | 'ink' | 'paper' | 'outline-light' | 'outline-dark'

const plateTones: Record<PlateTone, string> = {
  copper: 'bg-copper text-white hover:bg-copper-600 [&_.plate-cell]:border-white/25',
  ink: 'bg-ink text-paper hover:bg-graphite-800 [&_.plate-cell]:border-white/15',
  paper: 'bg-paper text-ink hover:bg-white [&_.plate-cell]:border-ink/12',
  'outline-light': 'text-paper ring-1 ring-inset ring-white/35 hover:bg-white/8 hover:ring-white/60 [&_.plate-cell]:border-white/25',
  'outline-dark': 'text-ink ring-1 ring-inset ring-ink/25 hover:bg-ink/[0.04] hover:ring-ink/50 [&_.plate-cell]:border-ink/20',
}

interface PlateProps {
  tone?: PlateTone
  size?: 'md' | 'lg'
  icon?: React.ReactNode
  className?: string
  children: React.ReactNode
}

function PlateInner({ icon, children, size }: { icon?: React.ReactNode; children: React.ReactNode; size: 'md' | 'lg' }) {
  return (
    <>
      <span className={cn('flex flex-1 items-center font-display font-medium tracking-[0.12em] uppercase', size === 'lg' ? 'px-6 text-[13px]' : 'px-5 text-xs')}>{children}</span>
      <span className={cn('plate-cell grid place-items-center overflow-hidden border-l', size === 'lg' ? 'w-14' : 'w-12')}>
        <span className="relative block size-[18px] overflow-hidden">
          <span className="absolute inset-0 transition-transform duration-500 ease-[var(--ease-brand)] group-hover:translate-x-full group-hover:-translate-y-full">{icon ?? <ArrowUpRight className="size-[18px]" strokeWidth={1.75} />}</span>
          <span className="absolute inset-0 -translate-x-full translate-y-full transition-transform duration-500 ease-[var(--ease-brand)] group-hover:translate-x-0 group-hover:translate-y-0">{icon ?? <ArrowUpRight className="size-[18px]" strokeWidth={1.75} />}</span>
        </span>
      </span>
    </>
  )
}

const plateBase = 'group inline-flex items-stretch justify-between text-left transition-[background-color,box-shadow,color] duration-300 outline-none focus-visible:ring-2 focus-visible:ring-copper-400 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent disabled:pointer-events-none disabled:opacity-60'

/** The site's signature CTA: a flat plate with a separated arrow cell. */
export function PlateLink({ tone = 'copper', size = 'lg', icon, className, children, ...props }: PlateProps & LinkProps) {
  return (
    <Link className={cn(plateBase, size === 'lg' ? 'h-14' : 'h-12', plateTones[tone], className)} {...props}>
      <PlateInner icon={icon} size={size}>
        {children}
      </PlateInner>
    </Link>
  )
}

export function PlateAnchor({ tone = 'copper', size = 'lg', icon, className, children, ...props }: PlateProps & React.ComponentProps<'a'>) {
  return (
    <a className={cn(plateBase, size === 'lg' ? 'h-14' : 'h-12', plateTones[tone], className)} {...props}>
      <PlateInner icon={icon} size={size}>
        {children}
      </PlateInner>
    </a>
  )
}

export function PlateButton({ tone = 'copper', size = 'lg', icon, className, children, loading, ...props }: PlateProps & React.ComponentProps<'button'> & { loading?: boolean }) {
  return (
    <button className={cn(plateBase, size === 'lg' ? 'h-14' : 'h-12', plateTones[tone], className)} aria-busy={loading || undefined} {...props}>
      <PlateInner icon={icon} size={size}>
        {children}
      </PlateInner>
    </button>
  )
}

/** Index + label used above section headings: "03 — Selected work". */
export function Eyebrow({ index, children, className, tone = 'dark' }: { index?: string; children: React.ReactNode; className?: string; tone?: 'dark' | 'light' }) {
  return (
    <p className={cn('eyebrow flex items-center gap-3', tone === 'light' ? 'text-steel-300' : 'text-stone-600', className)}>
      {index && <span className={tone === 'light' ? 'text-copper-400' : 'text-copper'}>{index}</span>}
      {index && <span aria-hidden className={cn('h-px w-8', tone === 'light' ? 'bg-white/25' : 'bg-ink/25')} />}
      <span>{children}</span>
    </p>
  )
}

/** Text link with a drawn underline and arrow. */
export function ArrowLink({ to, children, tone = 'dark', className, ...props }: { to: string; children: React.ReactNode; tone?: 'dark' | 'light'; className?: string } & Omit<LinkProps, 'to'>) {
  return (
    <Link to={to} className={cn('group inline-flex items-center gap-2 font-display text-[13px] font-medium tracking-[0.1em] uppercase', tone === 'light' ? 'text-paper' : 'text-ink', className)} {...props}>
      <span className="link-draw pb-1">{children}</span>
      <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.75} />
    </Link>
  )
}

/** Registration mark used at the corners of hero frames — a drafting-sheet detail. */
export function RegMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={cn('size-5', className)} fill="none" stroke="currentColor" strokeWidth="1">
      <path d="M10 0v20M0 10h20" />
      <circle cx="10" cy="10" r="4.5" />
    </svg>
  )
}

/** Horizontal dimension line: |←—— label ——→| */
export function DimensionLine({ label, className }: { label: string; className?: string }) {
  return (
    <div aria-hidden className={cn('flex items-center gap-3 text-[10px] tracking-[0.2em] uppercase', className)}>
      <span className="h-3 w-px bg-current" />
      <span className="h-px flex-1 bg-current/60" />
      <span className="font-display whitespace-nowrap">{label}</span>
      <span className="h-px flex-1 bg-current/60" />
      <span className="h-3 w-px bg-current" />
    </div>
  )
}

export function SampleTag({ children = 'Sample content', className, tone = 'dark' }: { children?: React.ReactNode; className?: string; tone?: 'dark' | 'light' }) {
  return (
    <span className={cn('eyebrow inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px]', tone === 'light' ? 'border-white/25 text-steel-200' : 'border-ink/20 text-stone-600', className)}>
      <span aria-hidden className="size-1.5 rounded-full bg-copper" />
      {children}
    </span>
  )
}
