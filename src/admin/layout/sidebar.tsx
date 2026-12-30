import * as React from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { ChevronDown, ExternalLink, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { LogoMark } from '@/components/brand/logo'
import { Tooltip } from '@/components/ui/menu'
import { buildInvoiceRows } from '@/lib/finance'
import { cn } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useUi } from '@/store/ui-store'
import { useStudioAccess } from '@/studio/hooks'
import { adminNav } from './nav-config'

const STUDIO_NAV_KEY = 'qf-studio-nav-open'
function useStudioGroupOpen() {
  const { pathname } = useLocation()
  const inStudio = pathname.startsWith('/admin/studio')
  const [open, setOpen] = React.useState(() => {
    try {
      return localStorage.getItem(STUDIO_NAV_KEY) !== '0'
    } catch {
      return true
    }
  })
  const toggle = () =>
    setOpen((o) => {
      try {
        localStorage.setItem(STUDIO_NAV_KEY, o ? '0' : '1')
      } catch {
        /* preference only */
      }
      return !o
    })
  return { open: open || inStudio, locked: inStudio, toggle }
}

function useNavBadges() {
  const enquiries = useBusiness((s) => s.enquiries)
  const invoices = useBusiness((s) => s.invoices)
  const clients = useBusiness((s) => s.clients)
  const payments = useBusiness((s) => s.payments)
  return React.useMemo(() => {
    const overdue = buildInvoiceRows(invoices, clients, payments).filter((r) => r.status === 'overdue').length
    return { '/admin/enquiries': enquiries.filter((e) => e.status === 'new').length, '/admin/invoices': overdue } as Record<string, number>
  }, [enquiries, invoices, clients, payments])
}

export function SidebarNav({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const badges = useNavBadges()
  const studio = useStudioAccess()
  const studioGroup = useStudioGroupOpen()
  const groups = adminNav.filter((g) => !g.studio || studio.role !== 'none')
  return (
    <nav aria-label="Admin" className="thin-scrollbar flex-1 overflow-y-auto px-3 pb-4">
      {groups.map((group, gi) => (
        <div key={group.label} className={cn(gi > 0 && 'mt-4')}>
          {collapsed ? (
            <div className="mx-2 mb-2 h-px bg-sidebar-border" aria-hidden />
          ) : group.studio ? (
            <button type="button" onClick={studioGroup.toggle} disabled={studioGroup.locked} aria-expanded={studioGroup.open} className="eyebrow mb-1 flex w-full items-center justify-between rounded px-2.5 text-left text-[10px] text-subtle-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-default disabled:hover:text-subtle-foreground">
              {group.label}
              {!studioGroup.locked && <ChevronDown className={cn('size-3.5 transition-transform', !studioGroup.open && '-rotate-90')} aria-hidden />}
            </button>
          ) : (
            <p className="eyebrow mb-1 px-2.5 text-[10px] text-subtle-foreground">{group.label}</p>
          )}
          <ul className={cn('grid gap-0.5', group.studio && !collapsed && !studioGroup.open && 'hidden')}>
            {group.items.map((item) => {
              const badge = badges[item.to]
              const link = (
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex h-[34px] items-center gap-3 rounded-md px-2.5 text-[13.5px] font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/25',
                      isActive ? 'bg-selected text-foreground' : 'text-muted-foreground hover:bg-hover hover:text-foreground',
                      collapsed && 'justify-center px-0',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span aria-hidden className={cn('absolute top-2 bottom-2 left-0 w-[2px] rounded-full bg-primary transition-opacity', isActive ? 'opacity-100' : 'opacity-0')} />
                      <item.icon className={cn('size-[18px] shrink-0', isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground')} strokeWidth={1.75} aria-hidden />
                      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                      {!!badge && !collapsed && <span className={cn('min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5 font-bold tabular-nums', item.to.includes('invoices') ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary-soft-foreground')}>{badge}</span>}
                      {!!badge && collapsed && <span aria-hidden className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary" />}
                      {collapsed && <span className="sr-only">{item.label}{badge ? ` (${badge})` : ''}</span>}
                    </>
                  )}
                </NavLink>
              )
              return (
                <li key={item.to}>
                  {collapsed ? (
                    <Tooltip content={item.label} side="right">
                      {link}
                    </Tooltip>
                  ) : (
                    link
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function SidebarBrand({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link to="/admin" className={cn('flex h-16 shrink-0 items-center gap-3 px-5 outline-none', collapsed && 'justify-center px-0')} aria-label="Quality Fabrications admin — dashboard">
      <LogoMark className="size-8" />
      {!collapsed && (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="font-display text-[13px] font-semibold tracking-[0.16em] uppercase">Quality</span>
          <span className="mt-1 text-[11px] font-medium text-muted-foreground">Business console</span>
        </span>
      )}
    </Link>
  )
}

export function DesktopSidebar() {
  const collapsed = useUi((s) => s.sidebarCollapsed)
  const toggle = useUi((s) => s.toggleSidebar)
  return (
    <aside className={cn('fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-300 ease-[var(--ease-brand)] lg:flex', collapsed ? 'w-[68px]' : 'w-64')}>
      <SidebarBrand collapsed={collapsed} />
      <SidebarNav collapsed={collapsed} />
      <div className={cn('flex gap-1 border-t border-sidebar-border p-2.5', collapsed ? 'flex-col items-center' : 'items-center')}>
        <Tooltip content="Open the public website in a new tab" side="right">
          <a href="/" target="_blank" rel="noreferrer" className={cn('flex h-9 min-w-0 flex-1 items-center gap-3 rounded-md px-2.5 text-[13px] font-semibold text-muted-foreground hover:bg-hover hover:text-foreground', collapsed && 'w-9 flex-none justify-center px-0')}>
            <ExternalLink className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
            {!collapsed && <span className="truncate">View website</span>}
            {collapsed && <span className="sr-only">View website</span>}
          </a>
        </Tooltip>
        <Tooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right">
          <button type="button" onClick={toggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-hover hover:text-foreground">
            {collapsed ? <PanelLeftOpen className="size-4" strokeWidth={1.75} /> : <PanelLeftClose className="size-4" strokeWidth={1.75} />}
          </button>
        </Tooltip>
      </div>
    </aside>
  )
}
