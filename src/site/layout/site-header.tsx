import * as React from 'react'
import { Link, useLocation, useMatches } from 'react-router'
import { NavigationMenu as NM } from 'radix-ui'
import { ChevronDown, Phone } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { Img } from '@/components/media/img'
import { cn, telHref } from '@/lib/utils'
import { sortedVisible, useContent } from '@/store/content-store'
import { ArrowLink, PlateLink } from '../components/primitives'
import { MobileMenu } from './mobile-menu'
import { primaryNav } from './nav'

export type HeroTone = 'dark' | 'light'

export function useHeroTone(): HeroTone {
  const matches = useMatches()
  const handle = matches.at(-1)?.handle as { tone?: HeroTone } | undefined
  return handle?.tone ?? 'light'
}

export function SiteHeader() {
  const tone = useHeroTone()
  const location = useLocation()
  const company = useContent((s) => s.company)
  const servicesAll = useContent((s) => s.services)
  const services = React.useMemo(() => sortedVisible(servicesAll), [servicesAll])
  const [scrolled, setScrolled] = React.useState(false)
  const [menu, setMenu] = React.useState('')
  const [active, setActive] = React.useState(0)

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  React.useEffect(() => setMenu(''), [location.pathname])

  const solid = scrolled || menu !== ''
  const onDark = !solid && tone === 'dark'
  const activeService = services[active] ?? services[0]
  const isActive = (item: { to: string; end?: boolean }) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow,color,backdrop-filter] duration-500 ease-[var(--ease-brand)]',
        solid ? 'bg-paper/92 text-ink shadow-[0_1px_0_rgb(11_12_14/0.08)] backdrop-blur-xl supports-[backdrop-filter]:bg-paper/90' : 'bg-transparent',
        onDark ? 'text-paper' : 'text-ink',
      )}
    >
      <NM.Root value={menu} onValueChange={setMenu} delayDuration={90} className="relative">
        <div className={cn('container-site flex items-center justify-between gap-4 transition-[height] duration-500 ease-[var(--ease-brand)]', scrolled ? 'h-16' : 'h-[76px] lg:h-[88px]')}>
          <Link to="/" className="relative z-10 -m-1 rounded-sm p-1 outline-none focus-visible:ring-2 focus-visible:ring-copper" aria-label="Quality Fabrications — home">
            <Logo tone="current" />
          </Link>

          <NM.List className="hidden items-center lg:flex">
            {primaryNav.map((item) =>
              'menu' in item ? (
                <NM.Item key={item.to} value="services">
                  <NM.Trigger className={cn(navItemClass, location.pathname.startsWith('/services') && 'after:scale-x-100')}>
                    {item.label}
                    <ChevronDown className="size-3.5 transition-transform duration-300 group-data-[state=open]:rotate-180" strokeWidth={2} aria-hidden />
                  </NM.Trigger>
                  <NM.Content className="w-full data-[motion^=from-]:animate-mega-in data-[motion^=to-]:animate-mega-out">
                    <div className="container-site grid grid-cols-12 gap-8 py-10 text-ink xl:gap-10">
                      <div className="col-span-3 flex flex-col">
                        <p className="eyebrow text-stone-600">Capabilities</p>
                        <p className="mt-4 font-display text-[28px] leading-[1.05] font-medium tracking-tight">Fabrication, from drawing to site.</p>
                        <p className="mt-4 text-sm leading-relaxed text-stone-600">Six disciplines delivered by one accountable workshop in Indore.</p>
                        <div className="mt-auto pt-6">
                          <NM.Link asChild>
                            <ArrowLink to="/services">All services</ArrowLink>
                          </NM.Link>
                        </div>
                      </div>
                      <ul className="col-span-6 grid grid-cols-2 content-start gap-x-8 border-l border-ink/10 pl-8 xl:pl-10">
                        {services.map((s, i) => (
                          <li key={s.id}>
                            <NM.Link asChild>
                              <Link
                                to={`/services/${s.slug}`}
                                onMouseEnter={() => setActive(i)}
                                onFocus={() => setActive(i)}
                                className="group/item flex gap-4 border-b border-ink/10 py-4 outline-none focus-visible:bg-ink/[0.03]"
                              >
                                <span className="spec pt-0.5 text-xs text-copper">{String(i + 1).padStart(2, '0')}</span>
                                <span className="min-w-0">
                                  <span className="block font-display text-[17px] font-medium tracking-tight transition-colors group-hover/item:text-copper">{s.title}</span>
                                  <span className="mt-1 line-clamp-2 block text-[13px] leading-relaxed text-stone-600">{s.summary}</span>
                                </span>
                              </Link>
                            </NM.Link>
                          </li>
                        ))}
                      </ul>
                      <div className="col-span-3">
                        {activeService && (
                          <div className="relative aspect-[4/5] overflow-hidden bg-graphite-800">
                            {services.map((s, i) => (
                              <Img key={s.id} src={s.image} alt="" sizes="22vw" wrapperClassName={cn('absolute inset-0 transition-opacity duration-500', i === active ? 'opacity-100' : 'opacity-0')} />
                            ))}
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent p-4 pt-16">
                              <p className="eyebrow text-paper/70">Featured</p>
                              <p className="mt-1 font-display text-base font-medium text-paper">{activeService.title}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </NM.Content>
                </NM.Item>
              ) : (
                <NM.Item key={item.to}>
                  <NM.Link asChild active={isActive(item)}>
                    <Link to={item.to} aria-current={isActive(item) ? 'page' : undefined} className={cn(navItemClass, isActive(item) && 'after:scale-x-100')}>
                      {item.label}
                    </Link>
                  </NM.Link>
                </NM.Item>
              ),
            )}
          </NM.List>

          <div className="flex items-center gap-2">
            <a href={telHref(company.phone)} className={cn('hidden items-center gap-2 px-3 text-[13px] font-semibold tabular-nums xl:inline-flex', onDark ? 'text-paper/85 hover:text-paper' : 'text-ink/75 hover:text-ink')}>
              <Phone className="size-4" strokeWidth={1.75} aria-hidden />
              {company.phone}
            </a>
            <PlateLink to="/request-quote" size="md" className="hidden h-11 xs:inline-flex [&_.plate-cell]:hidden lg:[&_.plate-cell]:grid">
              <span className="lg:hidden">Get a quote</span>
              <span className="hidden lg:inline">Request a Quote</span>
            </PlateLink>
            <MobileMenu onDark={onDark} />
          </div>
        </div>

        <div className="absolute inset-x-0 top-full">
          <NM.Viewport className="relative h-[var(--radix-navigation-menu-viewport-height)] w-full origin-top overflow-hidden border-b border-ink/10 bg-paper shadow-[0_30px_60px_-30px_rgb(11_12_14/0.35)] transition-[height] duration-300 ease-[var(--ease-brand)] data-[state=closed]:animate-mega-out data-[state=open]:animate-mega-in" />
        </div>
      </NM.Root>
    </header>
  )
}

const navItemClass =
  'group relative inline-flex h-10 items-center gap-1.5 px-2.5 text-[13.5px] font-semibold tracking-[0.01em] outline-none transition-opacity after:absolute after:inset-x-2.5 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-[var(--ease-brand)] hover:after:scale-x-100 focus-visible:after:scale-x-100 data-[state=open]:after:scale-x-100 xl:px-3.5 xl:text-[14px] xl:after:inset-x-3.5'
