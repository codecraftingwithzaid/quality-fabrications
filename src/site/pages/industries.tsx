import * as React from 'react'
import { Link, useLocation } from 'react-router'
import { Check } from 'lucide-react'
import { useSeo } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { publishedProjects, sortedVisible, useContent } from '@/store/content-store'
import { Img } from '@/components/media/img'
import { ParallaxImg, Reveal } from '../components/motion'
import { PageHeroLight } from '../components/page'
import { ArrowLink } from '../components/primitives'
import { FinalCta } from '../sections/closing'

export default function IndustriesPage() {
  useSeo('/industries')
  const all = useContent((s) => s.industries)
  const portfolio = useContent((s) => s.portfolio)
  const industries = React.useMemo(() => sortedVisible(all), [all])
  const { hash } = useLocation()
  const [active, setActive] = React.useState(industries[0]?.slug)

  React.useEffect(() => {
    if (!hash) return
    const el = document.getElementById(hash.slice(1))
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120)
  }, [hash])

  React.useEffect(() => {
    const obs = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: '-45% 0px -50% 0px' })
    industries.forEach((i) => {
      const el = document.getElementById(i.slug)
      if (el) obs.observe(el)
    })
    return () => obs.disconnect()
  }, [industries])

  return (
    <>
      <PageHeroLight
        crumbs={[{ label: 'Industries' }]}
        eyebrow="Industries we serve"
        index="01"
        title="Steelwork for the sectors that build and run industry."
        intro={<p>Each sector has its own codes, finishes, inspection habits and site constraints. We adapt our process to yours rather than the other way round.</p>}
      />

      <section className="bg-paper pb-24 lg:pb-36">
        <div className="container-site grid gap-10 lg:grid-cols-12 lg:gap-8">
          <nav aria-label="Industries" className="hidden lg:col-span-3 lg:block">
            <ol className="sticky top-28 grid border-t border-ink/12">
              {industries.map((ind, i) => (
                <li key={ind.id}>
                  <a href={`#${ind.slug}`} className={cn('flex items-baseline gap-4 border-b border-ink/12 py-3.5 text-[15px] font-semibold transition-colors', active === ind.slug ? 'text-ink' : 'text-stone-500 hover:text-ink')}>
                    <span className={cn('spec text-xs', active === ind.slug ? 'text-copper' : 'text-stone-500')}>{String(i + 1).padStart(2, '0')}</span>
                    {ind.name}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="grid gap-24 lg:col-span-9 lg:gap-32">
            {industries.map((ind, i) => {
              const projects = publishedProjects(portfolio).filter((p) => p.industryId === ind.id).slice(0, 2)
              return (
                <article key={ind.id} id={ind.slug} className="scroll-mt-28 border-t border-ink/12 pt-10" aria-labelledby={`${ind.slug}-h`}>
                  <div className="grid gap-10 md:grid-cols-9 md:gap-8">
                    <Reveal className="md:col-span-5">
                      <ParallaxImg src={ind.image} sizes="(min-width: 1024px) 40vw, 100vw" className={cn('aspect-[4/3]', i % 2 ? 'chamfer-br' : '[--chamfer:36px] chamfer')} strength={6} />
                    </Reveal>
                    <Reveal delay={0.08} className="md:col-span-4">
                      <p className="spec text-sm text-copper">{String(i + 1).padStart(2, '0')}</p>
                      <h2 id={`${ind.slug}-h`} className="mt-3 font-display text-[clamp(1.8rem,1.3rem+1.4vw,2.6rem)] leading-[1.05] font-medium tracking-[-0.03em]">
                        {ind.name}
                      </h2>
                      <p className="mt-5 text-[16px] leading-relaxed text-stone-600">{ind.description}</p>
                      <ul className="mt-6 grid gap-2.5 border-t border-ink/12 pt-5">
                        {ind.work.map((w) => (
                          <li key={w} className="flex items-start gap-3 text-[15px] font-medium">
                            <Check className="mt-0.5 size-4 shrink-0 text-copper" strokeWidth={2} aria-hidden />
                            {w}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-8">
                        <ArrowLink to="/request-quote">Discuss a project</ArrowLink>
                      </div>
                    </Reveal>
                  </div>
                  {projects.length > 0 && (
                    <div className="mt-10 grid gap-4 sm:grid-cols-2">
                      {projects.map((p) => (
                        <Link key={p.id} to={`/projects/${p.slug}`} className="group grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-4 border border-ink/12 bg-white p-3 hover:border-ink/30">
                          <Img src={p.images[0] ?? ind.image} alt="" sizes="96px" wrapperClassName="aspect-square" />
                          <span className="min-w-0">
                            <span className="eyebrow block text-stone-600">Project</span>
                            <span className="mt-1 block truncate font-display text-[17px] font-medium">{p.title}</span>
                            <span className="block truncate text-[13px] text-stone-600">{p.location}</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      </section>
      <FinalCta index="02" image="factory-hall" />
    </>
  )
}
