import * as React from 'react'
import { Navigate, Outlet, ScrollRestoration, useLocation, useMatches } from 'react-router'
import { m as motion } from 'motion/react'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/toaster'
import { PageSkeleton, RouteProgress, useNavigationLoading } from '@/components/ui/route-progress'
import { cn } from '@/lib/utils'
import { STORAGE_ERROR_EVENT } from '@/store/storage'
import { useUi } from '@/store/ui-store'
import { CommandPalette } from './command-palette'
import { DesktopSidebar } from './sidebar'
import { useAdminTheme } from './theme'
import { Topbar } from './topbar'

export default function AdminLayout() {
  const session = useUi((s) => s.session)
  const collapsed = useUi((s) => s.sidebarCollapsed)
  const location = useLocation()
  const resolved = useAdminTheme()
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const loading = useNavigationLoading(180)
  const immersive = useMatches().some((m) => (m.handle as { immersive?: boolean } | undefined)?.immersive)

  React.useEffect(() => {
    const onError = () => toast.error('Browser storage is full', { description: 'Large images could not be saved permanently. Remove some uploads or reset demo data in Company Settings.' })
    window.addEventListener(STORAGE_ERROR_EVENT, onError)
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, onError)
  }, [])

  if (!session) return <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />

  // Full-bleed workspace (Design Studio editor): same session guard, no sidebar or topbar.
  if (immersive)
    return (
      <div className="h-dvh overflow-hidden bg-background text-foreground">
        <main id="admin-main" tabIndex={-1} className="h-full outline-none">
          <Outlet />
        </main>
        <RouteProgress />
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
        <Toaster theme={resolved} />
      </div>
    )

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a href="#admin-main" className="fixed top-2 left-2 z-[70] -translate-y-20 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground focus:translate-y-0">
        Skip to content
      </a>
      <DesktopSidebar />
      <div className={cn('flex min-h-dvh min-w-0 flex-col transition-[padding] duration-300 ease-[var(--ease-brand)]', collapsed ? 'lg:pl-[68px]' : 'lg:pl-64')}>
        <Topbar onSearch={() => setPaletteOpen(true)} />
        <main id="admin-main" tabIndex={-1} className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8 lg:px-8">
          {loading ? (
            <PageSkeleton />
          ) : (
            <motion.div key={location.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
              <Outlet />
            </motion.div>
          )}
        </main>
      </div>
      <RouteProgress />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <Toaster theme={resolved} />
      <ScrollRestoration />
    </div>
  )
}
