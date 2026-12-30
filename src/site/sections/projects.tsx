import * as React from 'react'
import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import type { PortfolioProject } from '@/data/types'
import { Img } from '@/components/media/img'
import { cn } from '@/lib/utils'
import { publishedProjects, useContent } from '@/store/content-store'
import { Reveal } from '../components/motion'
import { ArrowLink, Eyebrow } from '../components/primitives'

export function ProjectCard({ project, aspect = 'aspect-[4/3]', sizes = '(min-width: 1024px) 50vw, 100vw', className, tone = 'dark', headingLevel = 'h3' }: { project: PortfolioProject; aspect?: string; sizes?: string; className?: string; tone?: 'dark' | 'light'; headingLevel?: 'h2' | 'h3' }) {
  const H = headingLevel
  const light = tone === 'light'
  return (
    <Link to={`/projects/${project.slug}`} className={cn('group block outline-none', className)}>
      <div className={cn('relative overflow-hidden bg-graphite-800', aspect)}>
        <Img src={project.images[0] ?? 'factory-hall'} sizes={sizes} wrapperClassName="absolute inset-0" className="transition-transform duration-[1.4s] ease-[var(--ease-brand)] group-hover:scale-[1.045]" />
        <span className="absolute top-4 left-4 bg-paper/92 px-2.5 py-1.5 font-display text-[10.5px] font-medium tracking-[0.14em] text-ink uppercase backdrop-blur">{project.category}</span>
        <span aria-hidden className="absolute right-4 bottom-4 grid size-12 translate-y-3 place-items-center bg-copper text-white opacity-0 transition-all duration-500 ease-[var(--ease-brand)] group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
          <ArrowUpRight className="size-5" strokeWidth={1.75} />
        </span>
      </div>
      <div className="mt-5 grid gap-2">
        <p className={cn('eyebrow', light ? 'text-steel-400' : 'text-stone-600')}>
          {project.location} <span className="text-copper">·</span> {project.year}
        </p>
        <H className={cn('font-display text-[24px] leading-tight font-medium tracking-[-0.02em] sm:text-[28px]', light ? 'text-paper' : 'text-ink')}>{project.title}</H>
        <p className={cn('line-clamp-2 max-w-xl text-[15px] leading-relaxed', light ? 'text-steel-300' : 'text-stone-600')}>{project.summary}</p>
        <span className={cn('mt-2 inline-flex items-center gap-2 font-display text-xs font-medium tracking-[0.12em] uppercase', light ? 'text-copper-300' : 'text-copper')}>
          <span className="link-draw pb-0.5">View project</span>
          <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.75} />
        </span>
      </div>
    </Link>
  )
}

export function FeaturedProjects({ index = '03' }: { index?: string }) {
  const portfolio = useContent((s) => s.portfolio)
  const featured = React.useMemo(() => publishedProjects(portfolio).filter((p) => p.featured).slice(0, 4), [portfolio])
  if (featured.length === 0) return null
  const [a, b, c, d] = featured

  return (
    <section className="bg-paper py-24 sm:py-28 lg:py-40" aria-labelledby="projects-heading">
      <div className="container-site">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-8">
            <Eyebrow index={index}>Selected work</Eyebrow>
            <h2 id="projects-heading" className="mt-7 max-w-[18ch] font-display text-heading font-medium">
              Projects delivered from shop floor to site.
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-3 lg:col-start-10 lg:justify-self-end">
            <ArrowLink to="/projects">View all projects</ArrowLink>
          </Reveal>
        </div>

        <div className="mt-16 grid gap-16 md:grid-cols-2 md:gap-x-8 lg:mt-20 lg:grid-cols-12 lg:gap-x-8 lg:gap-y-0">
          <div className="grid content-start gap-16 lg:col-span-7 lg:gap-28">
            {a && (
              <Reveal>
                <ProjectCard project={a} aspect="aspect-[4/3]" sizes="(min-width: 1024px) 56vw, (min-width: 768px) 48vw, 100vw" />
              </Reveal>
            )}
            {c && (
              <Reveal className="lg:ml-auto lg:w-[74%]">
                <ProjectCard project={c} aspect="aspect-[5/4]" sizes="(min-width: 1024px) 40vw, (min-width: 768px) 48vw, 100vw" />
              </Reveal>
            )}
          </div>
          <div className="grid content-start gap-16 md:pt-24 lg:col-span-4 lg:col-start-9 lg:gap-28 lg:pt-44">
            {b && (
              <Reveal delay={0.1}>
                <ProjectCard project={b} aspect="aspect-[4/5]" sizes="(min-width: 1024px) 32vw, (min-width: 768px) 48vw, 100vw" />
              </Reveal>
            )}
            {d && (
              <Reveal delay={0.1}>
                <ProjectCard project={d} aspect="aspect-square" sizes="(min-width: 1024px) 32vw, (min-width: 768px) 48vw, 100vw" />
              </Reveal>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
