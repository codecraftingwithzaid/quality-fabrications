import * as React from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Bell, Building2, CheckCheck, ChevronRight, DraftingCompass, FileText, FolderKanban, Inbox, LogOut, Menu, Monitor, Moon, Plus, ReceiptText, Search, Settings, Sun, UserRound } from 'lucide-react'
import { Avatar, Kbd } from '@/components/ui/surface'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger, Popover, PopoverContent, PopoverTrigger, Tooltip } from '@/components/ui/menu'
import { relativeTime } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useContent } from '@/store/content-store'
import { resolveTheme, useUi, type ThemePreference } from '@/store/ui-store'
import { useStudioAccess } from '@/studio/hooks'
import { useStudio } from '@/studio/store/studio-store'
import { flatNav, studioNav } from './nav-config'
import { SidebarBrand, SidebarNav } from './sidebar'
import { useThemeSwitcher } from './theme'
import { useCurrentUser } from '../lib/session'

function useCrumbs() {
  const { pathname } = useLocation()
  const s = useBusiness()
  const portfolio = useContent((c) => c.portfolio)
  const studioProjects = useStudio((x) => x.projects)
  const templates = useStudio((x) => x.templates)
  const parts = pathname.replace(/^\/admin\/?/, '').split('/').filter(Boolean)
  const crumbs: { label: string; to?: string }[] = [{ label: 'Dashboard', to: '/admin' }]
  if (parts.length === 0) return crumbs
  if (parts[0] === 'studio') {
    crumbs.push({ label: 'Design Studio', to: '/admin/studio' })
    const sec = parts[1] === 'editor' ? studioNav[1]! : studioNav.find((n) => n.to === `/admin/studio/${parts[1]}`)
    if (sec) crumbs.push({ label: sec.label, to: sec.to })
    if (parts[2]) crumbs.push({ label: (parts[1] === 'templates' ? templates.find((t) => t.id === parts[2])?.name : studioProjects.find((p) => p.id === parts[2])?.number) ?? 'Details' })
    return crumbs
  }
  const section = flatNav.find((n) => n.to === `/admin/${parts[0]}`)
  if (section) crumbs.push({ label: section.label, to: section.to })
  const id = parts[1]
  if (id) {
    const label =
      id === 'new'
        ? 'New'
        : (parts[0] === 'enquiries' && s.enquiries.find((e) => e.id === id)?.ref) ||
          (parts[0] === 'clients' && s.clients.find((c) => c.id === id)?.company) ||
          (parts[0] === 'quotations' && s.quotations.find((q) => q.id === id)?.number) ||
          (parts[0] === 'invoices' && s.invoices.find((i) => i.id === id)?.number) ||
          (parts[0] === 'projects' && s.projects.find((p) => p.id === id)?.name) ||
          (parts[0] === 'portfolio' && portfolio.find((p) => p.id === id)?.title) ||
          'Details'
    crumbs.push({ label, to: parts[2] ? `/admin/${parts[0]}/${id}` : undefined })
    if (parts[2] === 'edit') crumbs.push({ label: 'Edit' })
  }
  return crumbs
}

export function Topbar({ onSearch }: { onSearch: () => void }) {
  const crumbs = useCrumbs()
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const { pathname } = useLocation()
  React.useEffect(() => setMobileOpen(false), [pathname])

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/75">
      <div className="flex h-14 items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6 lg:px-8">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
          <Menu strokeWidth={1.75} />
        </Button>
        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex min-w-0 items-center gap-1.5 text-[13px]">
            {crumbs.map((c, i) => {
              const last = i === crumbs.length - 1
              return (
                <li key={`${c.label}-${i}`} className={cn('flex min-w-0 items-center gap-1.5', !last && 'hidden sm:flex')}>
                  {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-subtle-foreground max-sm:hidden" aria-hidden />}
                  {c.to && !last ? (
                    <Link to={c.to} className="truncate font-medium text-muted-foreground hover:text-foreground">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current="page" className="truncate font-semibold text-foreground">
                      {c.label}
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        </nav>

        <button type="button" onClick={onSearch} className="hidden h-9 w-64 items-center gap-2.5 rounded-md border border-border bg-card px-3 text-[13px] text-subtle-foreground shadow-card transition-colors hover:border-border-strong hover:text-muted-foreground md:flex xl:w-80">
          <Search className="size-4" strokeWidth={1.75} aria-hidden />
          <span className="flex-1 text-left">Search clients, enquiries, invoices…</span>
          <Kbd>Ctrl K</Kbd>
        </button>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onSearch} aria-label="Search">
          <Search strokeWidth={1.75} />
        </Button>
        <QuickCreate />
        <Notifications />
        <ThemeToggle />
        <ProfileMenu />
      </div>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="bg-sidebar p-0" aria-describedby={undefined}>
          <span className="sr-only" role="heading" aria-level={2}>
            Navigation
          </span>
          <SidebarBrand />
          <SidebarNav onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
    </header>
  )
}

function QuickCreate() {
  const navigate = useNavigate()
  const studio = useStudioAccess()
  const items = [
    ...(studio.can('project.create') ? [{ label: 'Drawing project', icon: DraftingCompass, to: '/admin/studio/new' }] : []),
    { label: 'Quotation', icon: FileText, to: '/admin/quotations/new' },
    { label: 'Invoice', icon: ReceiptText, to: '/admin/invoices/new/edit' },
    { label: 'Enquiry', icon: Inbox, to: '/admin/enquiries?new=1' },
    { label: 'Client', icon: Building2, to: '/admin/clients?new=1' },
    { label: 'Project', icon: FolderKanban, to: '/admin/projects?new=1' },
  ]
  return (
    <DropdownMenu>
      <Tooltip content="Create new">
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" className="size-9 sm:w-auto sm:px-3" aria-label="Create new">
            <Plus strokeWidth={2} />
            <span className="hidden sm:inline">New</span>
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent className="w-52">
        <DropdownMenuLabel>Create</DropdownMenuLabel>
        {items.map((i) => (
          <DropdownMenuItem key={i.label} onSelect={() => navigate(i.to)}>
            <i.icon /> {i.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Notifications() {
  const notifications = useBusiness((s) => s.notifications)
  const markRead = useBusiness((s) => s.markNotificationRead)
  const markAll = useBusiness((s) => s.markAllNotificationsRead)
  const navigate = useNavigate()
  const unread = notifications.filter((n) => !n.read).length
  const [open, setOpen] = React.useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip content="Notifications">
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
            <Bell strokeWidth={1.75} />
            {unread > 0 && <span aria-hidden className="absolute top-1.5 right-1.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] leading-4 font-bold text-primary-foreground ring-2 ring-background">{unread}</span>}
          </Button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent align="end" className="w-[min(92vw,24rem)] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          <Button variant="subtle" size="xs" onClick={markAll} disabled={!unread}>
            <CheckCheck /> Mark all read
          </Button>
        </div>
        <ul className="thin-scrollbar max-h-96 overflow-y-auto py-1">
          {notifications.slice(0, 12).map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => {
                  markRead(n.id)
                  setOpen(false)
                  if (n.link) navigate(n.link)
                }}
                className="flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-hover"
              >
                <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent ring-1 ring-border-strong' : 'bg-primary')} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[13px] font-semibold">{n.title}</span>
                    <span className="shrink-0 text-[11px] text-subtle-foreground">{relativeTime(n.at)}</span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-muted-foreground">{n.body}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

function ThemeToggle() {
  const theme = useUi((s) => s.theme)
  const switchTheme = useThemeSwitcher()
  const dark = resolveTheme(theme) === 'dark'
  return (
    <Tooltip content={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      <Button variant="ghost" size="icon" onClick={() => switchTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} data-theme={theme} className="hidden sm:inline-flex">
        <Sun className="hidden dark:block" strokeWidth={1.75} />
        <Moon className="dark:hidden" strokeWidth={1.75} />
      </Button>
    </Tooltip>
  )
}

function ProfileMenu() {
  const user = useCurrentUser()
  const theme = useUi((s) => s.theme)
  const signOut = useUi((s) => s.signOut)
  const switchTheme = useThemeSwitcher()
  const navigate = useNavigate()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="ml-0.5 flex items-center gap-2.5 rounded-md p-1 outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-ring/25 sm:pr-2.5" aria-label="Account menu">
          <Avatar name={user.name} size="sm" />
          <span className="hidden text-left leading-tight xl:block">
            <span className="block text-[13px] font-semibold">{user.name}</span>
            <span className="block text-[11px] text-muted-foreground">{user.title}</span>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <div className="px-2.5 py-2">
          <p className="text-[13px] font-semibold">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/admin/team')}>
          <UserRound /> Profile & team
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate('/admin/settings')}>
          <Settings /> Company settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(v) => switchTheme(v as ThemePreference)}>
          <DropdownMenuRadioItem value="light">
            <Sun /> Light
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon /> Dark
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <Monitor /> System
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            signOut()
            navigate('/admin/login')
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
