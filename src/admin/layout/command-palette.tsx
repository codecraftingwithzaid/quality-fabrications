import * as React from 'react'
import { useNavigate } from 'react-router'
import { Dialog as D } from 'radix-ui'
import { Building2, DraftingCompass, FileText, FolderKanban, Inbox, Moon, Plus, ReceiptText, Sun } from 'lucide-react'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/surface'
import { useBusiness } from '@/store/business-store'
import { resolveTheme, useUi } from '@/store/ui-store'
import { useStudioAccess } from '@/studio/hooks'
import { useStudio } from '@/studio/store/studio-store'
import { flatNav } from './nav-config'
import { useThemeSwitcher } from './theme'

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const navigate = useNavigate()
  const enquiries = useBusiness((s) => s.enquiries)
  const clients = useBusiness((s) => s.clients)
  const quotations = useBusiness((s) => s.quotations)
  const invoices = useBusiness((s) => s.invoices)
  const projects = useBusiness((s) => s.projects)
  const theme = useUi((s) => s.theme)
  const switchTheme = useThemeSwitcher()
  const studio = useStudioAccess()
  const drawings = useStudio((x) => x.projects)
  const nav = React.useMemo(() => flatNav.filter((n) => n.module !== 'studio' || studio.role !== 'none'), [studio.role])
  const clientName = React.useMemo(() => new Map(clients.map((c) => [c.id, c.company])), [clients])

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  const go = (to: string) => {
    onOpenChange(false)
    navigate(to)
  }

  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-graphite-950/50 backdrop-blur-[2px] data-[state=closed]:animate-overlay-out data-[state=open]:animate-overlay-in" />
        <D.Content className="fixed top-[12vh] left-1/2 z-50 w-[calc(100vw-1.5rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-popover shadow-overlay outline-none data-[state=open]:animate-pop-in" aria-describedby={undefined}>
          <D.Title className="sr-only">Search and commands</D.Title>
          <Command loop>
            <CommandInput placeholder="Search or jump to…" autoFocus />
            <CommandList>
              <CommandEmpty>No matches. Try a client name, enquiry ref or invoice number.</CommandEmpty>
              <CommandGroup heading="Quick actions">
                <CommandItem onSelect={() => go('/admin/quotations/new')}>
                  <Plus /> New quotation
                </CommandItem>
                <CommandItem onSelect={() => go('/admin/invoices/new/edit')}>
                  <Plus /> New invoice
                </CommandItem>
                <CommandItem onSelect={() => go('/admin/enquiries?new=1')}>
                  <Plus /> New enquiry
                </CommandItem>
                {studio.can('project.create') && (
                  <CommandItem onSelect={() => go('/admin/studio/new')}>
                    <Plus /> New design (drawing project)
                  </CommandItem>
                )}
                <CommandItem
                  onSelect={() => {
                    switchTheme(resolveTheme(theme) === 'dark' ? 'light' : 'dark')
                    onOpenChange(false)
                  }}
                >
                  {resolveTheme(theme) === 'dark' ? <Sun /> : <Moon />} Toggle light / dark mode
                </CommandItem>
              </CommandGroup>
              <CommandGroup heading="Go to">
                {nav.map((n) => (
                  <CommandItem key={n.to} value={`go ${n.label}`} onSelect={() => go(n.to)}>
                    <n.icon /> {n.label}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Enquiries">
                {[...enquiries].reverse().map((e) => (
                  <CommandItem key={e.id} value={`${e.ref} ${e.company} ${e.name} ${e.service}`} onSelect={() => go(`/admin/enquiries/${e.id}`)}>
                    <Inbox />
                    <span className="truncate">
                      <span className="font-semibold">{e.company || e.name}</span> <span className="text-muted-foreground">· {e.ref}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Clients">
                {clients.map((c) => (
                  <CommandItem key={c.id} value={`${c.company} ${c.contactName} ${c.code} ${c.gstin}`} onSelect={() => go(`/admin/clients/${c.id}`)}>
                    <Building2 /> <span className="truncate">{c.company}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Quotations">
                {quotations.map((q) => (
                  <CommandItem key={q.id} value={`${q.number} ${clientName.get(q.clientId) ?? ''} ${q.subject}`} onSelect={() => go(`/admin/quotations/${q.id}`)}>
                    <FileText />
                    <span className="truncate">
                      <span className="font-semibold tabular-nums">{q.number}</span> <span className="text-muted-foreground">· {clientName.get(q.clientId)}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Invoices">
                {invoices.map((i) => (
                  <CommandItem key={i.id} value={`${i.number} ${clientName.get(i.clientId) ?? ''}`} onSelect={() => go(`/admin/invoices/${i.id}`)}>
                    <ReceiptText />
                    <span className="truncate">
                      <span className="font-semibold tabular-nums">{i.number}</span> <span className="text-muted-foreground">· {clientName.get(i.clientId)}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
              {studio.role !== 'none' && (
                <CommandGroup heading="Drawing projects">
                  {drawings.map((p) => (
                    <CommandItem key={p.id} value={`${p.number} ${p.title} ${clientName.get(p.clientId) ?? ''}`} onSelect={() => go(`/admin/studio/projects/${p.id}`)}>
                      <DraftingCompass />
                      <span className="truncate">
                        <span className="font-semibold tabular-nums">{p.number}</span> <span className="text-muted-foreground">· {p.title}</span>
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              <CommandGroup heading="Projects">
                {projects.map((p) => (
                  <CommandItem key={p.id} value={`${p.code} ${p.name} ${clientName.get(p.clientId) ?? ''}`} onSelect={() => go(`/admin/projects/${p.id}`)}>
                    <FolderKanban /> <span className="truncate">{p.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
