import * as React from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { Dialog } from 'radix-ui'
import { m as motion, useReducedMotion } from 'motion/react'
import { ChevronDown, Mail, Menu, MessageCircle, Phone, X } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { cn, telHref, whatsappHref } from '@/lib/utils'
import { sortedVisible, useContent } from '@/store/content-store'
import { EASE } from '../components/motion'
import { PlateLink } from '../components/primitives'
import { primaryNav } from './nav'

export function MobileMenu({ onDark }: { onDark: boolean }) {
  const [open, setOpen] = React.useState(false)
  const [servicesOpen, setServicesOpen] = React.useState(false)
  const location = useLocation()
  const reduce = useReducedMotion()
  const company = useContent((s) => s.company)
  const track = useContent((s) => s.track)
  const servicesAll = useContent((s) => s.services)
  const services = React.useMemo(() => sortedVisible(servicesAll), [servicesAll])

  React.useEffect(() => setOpen(false), [location.pathname])

  const item = (i: number) => ({
    initial: reduce ? { opacity: 0 } : { opacity: 0, y: 28 },
    animate: reduce ? { opacity: 1 } : { opacity: 1, y: 0 },
    transition: { delay: 0.08 + i * 0.045, duration: 0.7, ease: EASE },
  })

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className={cn('relative grid size-11 place-items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-copper lg:hidden', onDark ? 'text-paper' : 'text-ink')}
        aria-label="Open menu"
      >
        <Menu className="size-6" strokeWidth={1.5} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content className="fixed inset-0 z-50 flex flex-col overflow-y-auto overscroll-contain bg-ink text-paper outline-none data-[state=closed]:animate-overlay-out data-[state=open]:animate-overlay-in" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Site menu</Dialog.Title>
          <div aria-hidden className="drafting-grid pointer-events-none absolute inset-0" />
          <div className="container-site relative flex h-[76px] shrink-0 items-center justify-between">
            <Link to="/" aria-label="Quality Fabrications — home" className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-copper">
              <Logo tone="light" />
            </Link>
            <Dialog.Close className="grid size-11 place-items-center rounded-sm text-paper outline-none focus-visible:ring-2 focus-visible:ring-copper" aria-label="Close menu">
              <X className="size-6" strokeWidth={1.5} />
            </Dialog.Close>
          </div>

          <nav aria-label="Primary" className="container-site relative flex-1 pt-4">
            <ul className="border-t border-white/10">
              {primaryNav.map((nav, i) => (
                <motion.li key={nav.to} {...item(i)} className="border-b border-white/10">
                  {'menu' in nav ? (
                    <>
                      <button type="button" onClick={() => setServicesOpen((v) => !v)} aria-expanded={servicesOpen} className="flex w-full items-baseline gap-4 py-3.5 text-left outline-none focus-visible:text-copper-400">
                        <span className="spec w-6 text-xs text-copper-400">{String(i + 1).padStart(2, '0')}</span>
                        <span className="flex-1 font-display text-[34px] leading-none font-medium tracking-tight xs:text-[40px]">{nav.label}</span>
                        <ChevronDown className={cn('size-6 self-center text-steel-300 transition-transform duration-300', servicesOpen && 'rotate-180')} strokeWidth={1.5} />
                      </button>
                      <motion.ul initial={false} animate={{ height: servicesOpen ? 'auto' : 0, opacity: servicesOpen ? 1 : 0 }} transition={{ duration: 0.4, ease: EASE }} className="overflow-hidden pl-10">
                        <li>
                          <Link to="/services" className="block py-2.5 text-[15px] font-semibold text-copper-400">
                            All services
                          </Link>
                        </li>
                        {services.map((s) => (
                          <li key={s.id}>
                            <Link to={`/services/${s.slug}`} className="block py-2.5 text-[15px] text-steel-200 hover:text-paper">
                              {s.title}
                            </Link>
                          </li>
                        ))}
                        <li className="h-3" />
                      </motion.ul>
                    </>
                  ) : (
                    <NavLink to={nav.to} end={'end' in nav ? nav.end : undefined} className={({ isActive }) => cn('flex items-baseline gap-4 py-3.5 outline-none focus-visible:text-copper-400', isActive && 'text-copper-400')}>
                      <span className="spec w-6 text-xs text-copper-400">{String(i + 1).padStart(2, '0')}</span>
                      <span className="font-display text-[34px] leading-none font-medium tracking-tight xs:text-[40px]">{nav.label}</span>
                    </NavLink>
                  )}
                </motion.li>
              ))}
              <motion.li {...item(primaryNav.length)} className="border-b border-white/10">
                <NavLink to="/quality-safety" className="flex items-baseline gap-4 py-3.5">
                  <span className="spec w-6 text-xs text-copper-400">08</span>
                  <span className="font-display text-[34px] leading-none font-medium tracking-tight xs:text-[40px]">Quality & Safety</span>
                </NavLink>
              </motion.li>
            </ul>
          </nav>

          <motion.div {...item(primaryNav.length + 1)} className="container-site relative grid shrink-0 gap-3 pt-10 pb-[max(2rem,env(safe-area-inset-bottom))]">
            <PlateLink to="/request-quote" className="w-full">
              Request a Quote
            </PlateLink>
            <div className="grid grid-cols-2 gap-3">
              <a href={telHref(company.phone)} onClick={() => track('phone_click', location.pathname)} className="flex h-12 items-center justify-center gap-2 text-sm font-semibold ring-1 ring-white/20 ring-inset">
                <Phone className="size-4" strokeWidth={1.75} /> Call
              </a>
              <a href={whatsappHref(company.whatsapp, 'Hello Quality Fabrications, I have a fabrication enquiry.')} target="_blank" rel="noreferrer" onClick={() => track('whatsapp_click', location.pathname)} className="flex h-12 items-center justify-center gap-2 text-sm font-semibold ring-1 ring-white/20 ring-inset">
                <MessageCircle className="size-4" strokeWidth={1.75} /> WhatsApp
              </a>
            </div>
            <a href={`mailto:${company.email}`} className="mt-2 inline-flex items-center gap-2 text-sm text-steel-300">
              <Mail className="size-4" strokeWidth={1.75} /> {company.email}
            </a>
            <p className="text-sm leading-relaxed text-steel-400">
              {company.address.line1}, {company.address.city}, {company.address.state} {company.address.pincode}
            </p>
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
