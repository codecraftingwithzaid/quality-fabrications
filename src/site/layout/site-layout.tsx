import * as React from 'react'
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { AnimatePresence, m as motion } from 'motion/react'
import { MessageCircle, Phone } from 'lucide-react'
import { telHref, whatsappHref } from '@/lib/utils'
import { RouteProgress } from '@/components/ui/route-progress'
import { useContent } from '@/store/content-store'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

export function SiteLayout() {
  const location = useLocation()
  React.useEffect(() => {
    document.documentElement.classList.remove('dark')
  }, [])
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <a href="#main" className="fixed top-3 left-3 z-[70] -translate-y-24 bg-copper px-4 py-3 text-sm font-semibold text-white transition-transform focus:translate-y-0">
        Skip to content
      </a>
      <RouteProgress />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        <motion.div key={location.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
          <Outlet />
        </motion.div>
      </main>
      <SiteFooter />
      <MobileActionBar />
      <ScrollRestoration />
    </div>
  )
}

/** Sticky call / WhatsApp / quote bar on phones, shown once the visitor scrolls past the hero. */
function MobileActionBar() {
  const { pathname } = useLocation()
  const company = useContent((s) => s.company)
  const track = useContent((s) => s.track)
  const [show, setShow] = React.useState(false)
  const hidden = pathname === '/contact' || pathname === '/request-quote'

  React.useEffect(() => {
    const onScroll = () => {
      const nearBottom = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 160
      setShow(window.scrollY > 520 && !nearBottom)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [pathname])

  return (
    <AnimatePresence>
      {show && !hidden && (
        <motion.nav
          aria-label="Quick contact"
          initial={{ y: '110%' }}
          animate={{ y: 0 }}
          exit={{ y: '110%' }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-[1fr_1fr_1.35fr] border-t border-white/10 bg-ink/95 pb-[env(safe-area-inset-bottom)] text-paper backdrop-blur-lg md:hidden"
        >
          <a href={telHref(company.phone)} onClick={() => track('phone_click', pathname)} className="flex h-14 items-center justify-center gap-2 text-[13px] font-semibold">
            <Phone className="size-4 text-copper-400" strokeWidth={1.75} aria-hidden /> Call
          </a>
          <a
            href={whatsappHref(company.whatsapp, 'Hello Quality Fabrications, I have a fabrication enquiry.')}
            target="_blank"
            rel="noreferrer"
            onClick={() => track('whatsapp_click', pathname)}
            className="flex h-14 items-center justify-center gap-2 border-x border-white/10 text-[13px] font-semibold"
          >
            <MessageCircle className="size-4 text-copper-400" strokeWidth={1.75} aria-hidden /> WhatsApp
          </a>
          <Link to="/request-quote" className="flex h-14 items-center justify-center bg-copper font-display text-[12px] font-medium tracking-[0.12em] uppercase">
            Request a quote
          </Link>
        </motion.nav>
      )}
    </AnimatePresence>
  )
}
