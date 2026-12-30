import { cn } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { CountUp, Reveal } from '../components/motion'

export function StatsBand({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const stats = useContent((s) => s.content.stats)
  const showNote = useContent((s) => s.content.showSampleLabels)
  const dark = tone === 'dark'
  return (
    <section id="stats" aria-label="Company at a glance" className={cn('relative', dark ? 'bg-ink text-paper' : 'bg-paper text-ink')}>
      <div className="container-site">
        <dl className={cn('grid grid-cols-2 border-t lg:grid-cols-4', dark ? 'border-white/10' : 'border-ink/12')}>
          {stats.map((s, i) => (
            <Reveal key={s.id} delay={i * 0.08} className={cn('flex min-w-0 flex-col py-10 lg:py-16', i % 2 === 1 ? 'border-l pl-4 sm:pl-8' : 'pr-4 sm:pr-8', i >= 2 && 'border-t lg:border-t-0', i === 2 && 'lg:border-l lg:pl-8', i > 0 && 'lg:pl-8', dark ? 'border-white/10' : 'border-ink/12')}>
              <dt className={cn('eyebrow order-2 mt-5', dark ? 'text-steel-300' : 'text-stone-600')}>{s.label}</dt>
              <dd className="order-1 flex items-baseline font-display text-[clamp(2rem,0.9rem+5vw,5.5rem)] leading-none font-light tracking-[-0.04em] whitespace-nowrap">
                <CountUp value={s.value} />
                <span className={cn('ml-1 text-[0.42em] font-medium tracking-normal', dark ? 'text-copper-400' : 'text-copper')}>{s.suffix.trim()}</span>
              </dd>
              <dd className={cn('order-3 mt-3 max-w-[30ch] text-[13px] leading-relaxed sm:text-sm', dark ? 'text-steel-400' : 'text-stone-600')}>{s.description}</dd>
            </Reveal>
          ))}
        </dl>
        {showNote && <p className={cn('pb-8 text-[11px] tracking-wide', dark ? 'text-steel-400' : 'text-stone-500')}>Figures shown are illustrative placeholders, editable in Website Management.</p>}
      </div>
    </section>
  )
}
