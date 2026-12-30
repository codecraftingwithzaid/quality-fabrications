import * as React from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/controls'
import { EmptyState, Table, TBody, TD, TH, THead, TR } from '@/components/ui/surface'
import { cn } from '@/lib/utils'

export interface Column<T> {
  id: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  sort?: (row: T) => string | number
  align?: 'left' | 'right' | 'center'
  className?: string
  /** Hide below a breakpoint to keep tables readable on tablets. */
  hideBelow?: 'md' | 'lg' | 'xl'
}

interface DataTableProps<T> {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  /** Card renderer used below `md` instead of the table. */
  mobileCard?: (row: T) => React.ReactNode
  initialSort?: { id: string; dir: 'asc' | 'desc' }
  pageSize?: number
  empty?: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode }
  caption?: string
  footer?: React.ReactNode
}

const hide = { md: 'hidden md:table-cell', lg: 'hidden lg:table-cell', xl: 'hidden xl:table-cell' }

export function DataTable<T>({ rows, columns, rowKey, onRowClick, mobileCard, initialSort, pageSize: initialPageSize = 10, empty, caption, footer }: DataTableProps<T>) {
  const [sort, setSort] = React.useState(initialSort)
  const [page, setPage] = React.useState(0)
  const [pageSize, setPageSize] = React.useState(initialPageSize)

  const sorted = React.useMemo(() => {
    const col = columns.find((c) => c.id === sort?.id)
    if (!col?.sort || !sort) return rows
    const get = col.sort
    return [...rows].sort((a, b) => {
      const va = get(a)
      const vb = get(b)
      const r = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'en', { numeric: true })
      return sort.dir === 'asc' ? r : -r
    })
  }, [rows, columns, sort])

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  React.useEffect(() => setPage(0), [rows.length, pageSize])
  const current = sorted.slice(page * pageSize, page * pageSize + pageSize)

  if (rows.length === 0 && empty) return <EmptyState icon={empty.icon} title={empty.title} description={empty.description} action={empty.action} />

  const toggleSort = (id: string) => setSort((s) => (s?.id === id ? { id, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { id, dir: 'desc' }))

  return (
    <div className="min-w-0">
      {mobileCard && (
        <ul className="grid divide-y divide-border md:hidden" aria-label={caption}>
          {current.map((row) => (
            <li key={rowKey(row)}>
              {onRowClick ? (
                <button type="button" onClick={() => onRowClick(row)} className="block w-full px-4 py-3.5 text-left transition-colors hover:bg-hover/60">
                  {mobileCard(row)}
                </button>
              ) : (
                <div className="px-4 py-3.5">{mobileCard(row)}</div>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className={cn(mobileCard && 'hidden md:block')}>
        <Table>
          {caption && <caption className="sr-only">{caption}</caption>}
          <THead>
            <tr>
              {columns.map((c) => {
                const active = sort?.id === c.id
                return (
                  <TH key={c.id} className={cn(c.align === 'right' && 'text-right', c.align === 'center' && 'text-center', c.hideBelow && hide[c.hideBelow], c.className)} aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.sort ? (
                      <button type="button" onClick={() => toggleSort(c.id)} className={cn('-mx-1 inline-flex items-center gap-1 rounded px-1 uppercase hover:text-foreground', active && 'text-foreground', c.align === 'right' && 'flex-row-reverse')}>
                        {c.header}
                        {active ? sort!.dir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-50" />}
                      </button>
                    ) : (
                      c.header
                    )}
                  </TH>
                )
              })}
            </tr>
          </THead>
          <TBody>
            {current.map((row) => (
              <TR
                key={rowKey(row)}
                data-clickable={!!onRowClick}
                onClick={onRowClick ? (e) => !(e.target as HTMLElement).closest('a,button,[role="menuitem"],input,label') && onRowClick(row) : undefined}
                onKeyDown={onRowClick ? (e) => e.key === 'Enter' && e.target === e.currentTarget && onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                className="outline-none focus-visible:bg-hover/70"
              >
                {columns.map((c) => (
                  <TD key={c.id} className={cn(c.align === 'right' && 'text-right', c.align === 'center' && 'text-center', c.hideBelow && hide[c.hideBelow], c.className)}>
                    {c.cell(row)}
                  </TD>
                ))}
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      {footer}
      {sorted.length > Math.min(pageSize, 10) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
          <p className="text-[13px] text-muted-foreground tabular-nums">
            {page * pageSize + 1}–{Math.min(sorted.length, (page + 1) * pageSize)} of {sorted.length}
          </p>
          <div className="flex items-center gap-2">
            <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
              <SelectTrigger size="sm" className="w-[7.5rem]" aria-label="Rows per page">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 20, 50].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n} per page
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon-sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous page">
              <ChevronLeft />
            </Button>
            <span className="min-w-14 text-center text-[13px] font-semibold tabular-nums">
              {page + 1} / {pages}
            </span>
            <Button variant="outline" size="icon-sm" onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} aria-label="Next page">
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
