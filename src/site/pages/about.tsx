import { useSeo } from '@/lib/seo'
import { useContent } from '@/store/content-store'
import { Img } from '@/components/media/img'
import { ParallaxImg, Reveal, RevealGroup, RevealItem } from '../components/motion'
import { PageHeroLight, SectionHeader } from '../components/page'
import { DimensionLine, Eyebrow } from '../components/primitives'
import { StatsBand } from '../sections/stats'
import { FinalCta } from '../sections/closing'

export default function AboutPage() {
  useSeo('/about')
  const page = useContent((s) => s.content.aboutPage)
  const facts = useContent((s) => s.content.infrastructure.facts)

  return (
    <>
      <PageHeroLight crumbs={[{ label: 'About us' }]} eyebrow="About us" index="01" title={page.heading} intro={<p>{page.intro}</p>}>
        <Reveal className="mt-16 lg:mt-24">
          <ParallaxImg src="factory-crane-bay" priority sizes="100vw" className="aspect-[4/3] sm:aspect-[16/9] lg:aspect-[21/9] [--chamfer:56px] chamfer" />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="spec text-[11px] tracking-[0.12em] text-stone-600 uppercase">
              <span className="text-copper">Fig. 01 — </span>Fabrication bay with overhead cranes, Sanwer Road works
            </p>
            {facts[0] && <DimensionLine label={`${facts[0].label} · ${facts[0].value}`} className="hidden w-96 text-stone-500 md:flex" />}
          </div>
        </Reveal>
      </PageHeroLight>

      <section className="bg-paper pb-24 sm:pb-28 lg:pb-40" aria-labelledby="story-heading">
        <div className="container-site grid gap-12 border-t border-ink/12 pt-16 lg:grid-cols-12 lg:gap-8 lg:pt-24">
          <Reveal className="lg:col-span-4">
            <Eyebrow index="02">Our story</Eyebrow>
            <h2 id="story-heading" className="mt-7 font-display text-heading font-medium">
              Fabricators first.
            </h2>
          </Reveal>
          <div className="grid gap-6 text-[17px] leading-relaxed text-stone-600 lg:col-span-7 lg:col-start-6 lg:text-[18px]">
            {page.story.map((p, i) => (
              <Reveal key={i} delay={i * 0.05}>
                <p className={i === 0 ? 'font-display text-[22px] leading-[1.45] tracking-[-0.01em] text-ink lg:text-[26px]' : ''}>{p}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <StatsBand />

      <section className="bg-ink py-24 text-paper sm:py-28 lg:py-40" aria-labelledby="values-heading">
        <div className="container-site">
          <SectionHeader index="03" eyebrow="What we stand for" title="Four commitments on every job." tone="light" id="values-heading" aside="These are not slogans on a wall. They decide how we plan, how we build and what we tell you when something changes." />
          <RevealGroup className="mt-16 grid border-t border-white/10 sm:grid-cols-2 lg:grid-cols-4">
            {page.values.map((v, i) => (
              <RevealItem key={v.title} className={`border-b border-white/10 py-10 sm:px-0 lg:border-b-0 lg:px-8 lg:py-14 ${i % 2 === 1 ? 'sm:border-l sm:pl-8' : 'sm:pr-8'} ${i > 0 ? 'lg:border-l' : 'lg:pl-0'}`}>
                <span className="font-display text-[56px] leading-none font-light text-copper-400">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-8 font-display text-[26px] font-medium tracking-tight">{v.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-steel-300">{v.text}</p>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      <section className="bg-paper py-24 sm:py-28 lg:py-40" aria-labelledby="approach-heading">
        <div className="container-site">
          <SectionHeader index="04" eyebrow="How we work" title="A clear path from drawing to handover." id="approach-heading" />
          <ol className="mt-16 grid gap-0 md:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {page.approach.map((step, i) => (
              <Reveal as="li" key={step.title} delay={i * 0.08} className="border-t border-ink/15 py-8 md:pr-6 lg:pr-0">
                <DimensionLine label={`Stage ${String(i + 1).padStart(2, '0')}`} className="text-copper" />
                <h3 className="mt-8 font-display text-[24px] leading-tight font-medium tracking-tight">{step.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-stone-600">{step.text}</p>
              </Reveal>
            ))}
          </ol>

          <div className="mt-20 grid gap-4 sm:grid-cols-2 lg:mt-28 lg:grid-cols-12 lg:gap-6">
            <Reveal className="sm:col-span-2 lg:col-span-7">
              <Img src="welder-mask" sizes="(min-width: 1024px) 56vw, 100vw" wrapperClassName="aspect-[16/10]" />
            </Reveal>
            <Reveal delay={0.08} className="lg:col-span-5">
              <Img src="crew-ppe" sizes="(min-width: 1024px) 38vw, 50vw" wrapperClassName="aspect-[4/5] lg:aspect-auto lg:h-full" />
            </Reveal>
            <Reveal delay={0.12} className="lg:col-span-4">
              <Img src="vernier-drawing" sizes="(min-width: 1024px) 30vw, 50vw" wrapperClassName="aspect-square" />
            </Reveal>
            <Reveal delay={0.16} className="flex flex-col justify-end bg-paper-100 p-8 sm:col-span-2 lg:col-span-8 lg:p-12">
              <p className="font-display text-[26px] leading-[1.25] tracking-[-0.015em] text-ink lg:text-[34px]">“We would rather ask one more question before cutting than make one more trip to site after delivery.”</p>
              <p className="eyebrow mt-6 text-stone-600">Our production principle</p>
            </Reveal>
          </div>
        </div>
      </section>

      <FinalCta index="05" image="beam-welder-sunset" />
    </>
  )
}
