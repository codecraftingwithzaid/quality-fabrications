import * as React from 'react'
import { ArrowDown, ArrowUp, ListPlus, Plus, Trash2 } from 'lucide-react'
import type { CommercialDoc, ExtraCharge, LineItem } from '@/data/types'
import { Button } from '@/components/ui/button'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, Tooltip } from '@/components/ui/menu'
import { GST_RATES, lineAmounts, UNITS, type Totals } from '@/lib/finance'
import { cn, formatINR, uid } from '@/lib/utils'

const templates: Omit<LineItem, 'id'>[] = [
  { description: 'Structural steel fabrication', specification: 'IS 2062 E250, built-up and rolled sections, to approved drawings', hsn: '7308', qty: 1, unit: 'MT', rate: 92000, discountPct: 0, taxPct: 18 },
  { description: 'Surface preparation & painting', specification: 'Shot blasting Sa 2½, primer + finish coat as specified', hsn: '7308', qty: 1, unit: 'MT', rate: 6500, discountPct: 0, taxPct: 18 },
  { description: 'Erection at site', specification: 'Crane, tools and supervision; civil work by client', hsn: '9954', qty: 1, unit: 'MT', rate: 9500, discountPct: 0, taxPct: 18 },
  { description: 'SS 304 fabrication', specification: 'Fabrication with TIG welding, pickling and passivation', hsn: '7309', qty: 1, unit: 'Kg', rate: 420, discountPct: 0, taxPct: 18 },
  { description: 'CNC profile cutting', specification: 'Plasma cutting to DXF, deburred', hsn: '7326', qty: 1, unit: 'Nos', rate: 650, discountPct: 0, taxPct: 18 },
  { description: 'Hot-dip galvanising', specification: 'Average coating 80 µm', hsn: '7308', qty: 1, unit: 'MT', rate: 15000, discountPct: 0, taxPct: 18 },
]

function num(v: string) {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

function NumberCell({ label, value, onChange, suffix, readOnly, className }: { label: string; value: number; onChange: (n: number) => void; suffix?: string; readOnly?: boolean; className?: string }) {
  const id = React.useId()
  return (
    <div className={cn('grid min-w-0 gap-1', className)}>
      <label htmlFor={id} className="text-[11px] font-semibold text-muted-foreground">
        {label}
      </label>
      <div className="relative">
        <Input id={id} type="number" inputMode="decimal" min={0} step="any" value={Number.isFinite(value) ? value : 0} readOnly={readOnly} onChange={(e) => onChange(num(e.target.value))} className={cn('h-8 px-2 text-right tabular-nums', suffix && 'pr-6')} />
        {suffix && <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  )
}

export function LineItemsEditor({ doc, onChange, readOnly, errors }: { doc: CommercialDoc; onChange: (patch: Partial<CommercialDoc>) => void; readOnly?: boolean; errors?: Record<string, string> }) {
  const setItem = (id: string, patch: Partial<LineItem>) => onChange({ items: doc.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) })
  const add = (t?: Omit<LineItem, 'id'>) => onChange({ items: [...doc.items, { id: uid('li'), description: '', specification: '', hsn: '7308', qty: 1, unit: 'MT', rate: 0, discountPct: 0, taxPct: 18, ...t }] })
  const move = (i: number, d: -1 | 1) => {
    const items = [...doc.items]
    const j = i + d
    if (j < 0 || j >= items.length) return
    ;[items[i], items[j]] = [items[j]!, items[i]!]
    onChange({ items })
  }

  return (
    <div className="grid gap-3">
      {doc.items.map((it, i) => {
        const a = lineAmounts(it)
        const err = errors?.[it.id]
        return (
          <div key={it.id} className={cn('rounded-lg border bg-card p-3 sm:p-4', err ? 'border-danger/60' : 'border-border')}>
            <div className="flex items-start gap-2">
              <span className="mt-1.5 grid size-6 shrink-0 place-items-center rounded bg-muted text-[11px] font-bold text-muted-foreground tabular-nums">{i + 1}</span>
              <div className="grid min-w-0 flex-1 gap-2">
                <label className="sr-only" htmlFor={`${it.id}-d`}>
                  Item {i + 1} description
                </label>
                <Input id={`${it.id}-d`} value={it.description} readOnly={readOnly} onChange={(e) => setItem(it.id, { description: e.target.value })} placeholder="Item description, e.g. Main frame columns & rafters" className="font-semibold" aria-invalid={err ? true : undefined} />
                <label className="sr-only" htmlFor={`${it.id}-s`}>
                  Item {i + 1} specification
                </label>
                <Textarea id={`${it.id}-s`} rows={2} value={it.specification} readOnly={readOnly} onChange={(e) => setItem(it.id, { specification: e.target.value })} placeholder="Specification: material grade, thickness, finish, standard…" className="min-h-0 text-[13px]" />
              </div>
              {!readOnly && (
                <div className="flex shrink-0 flex-col gap-0.5">
                  <Tooltip content="Move up">
                    <Button variant="subtle" size="icon-xs" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move item up">
                      <ArrowUp />
                    </Button>
                  </Tooltip>
                  <Tooltip content="Move down">
                    <Button variant="subtle" size="icon-xs" onClick={() => move(i, 1)} disabled={i === doc.items.length - 1} aria-label="Move item down">
                      <ArrowDown />
                    </Button>
                  </Tooltip>
                  <Tooltip content="Remove item">
                    <Button variant="subtle" size="icon-xs" onClick={() => onChange({ items: doc.items.filter((x) => x.id !== it.id) })} disabled={doc.items.length === 1} aria-label="Remove item" className="hover:text-danger">
                      <Trash2 />
                    </Button>
                  </Tooltip>
                </div>
              )}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6 sm:pl-8">
              <div className="grid min-w-0 gap-1">
                <label htmlFor={`${it.id}-h`} className="text-[11px] font-semibold text-muted-foreground">
                  HSN/SAC
                </label>
                <Input id={`${it.id}-h`} value={it.hsn} readOnly={readOnly} onChange={(e) => setItem(it.id, { hsn: e.target.value.replace(/\D/g, '').slice(0, 8) })} className="h-8 px-2 tabular-nums" inputMode="numeric" />
              </div>
              <NumberCell label="Qty" value={it.qty} readOnly={readOnly} onChange={(qty) => setItem(it.id, { qty })} />
              <div className="grid min-w-0 gap-1">
                <label htmlFor={`${it.id}-u`} className="text-[11px] font-semibold text-muted-foreground">
                  Unit
                </label>
                <NativeSelect id={`${it.id}-u`} value={it.unit} disabled={readOnly} onChange={(e) => setItem(it.id, { unit: e.target.value })} className="h-8 pl-2 text-[13px]">
                  {UNITS.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </NativeSelect>
              </div>
              <NumberCell label="Rate (₹)" value={it.rate} readOnly={readOnly} onChange={(rate) => setItem(it.id, { rate })} />
              <NumberCell label="Discount" value={it.discountPct} suffix="%" readOnly={readOnly} onChange={(d) => setItem(it.id, { discountPct: Math.min(100, d) })} />
              <div className="grid min-w-0 gap-1">
                <label htmlFor={`${it.id}-t`} className="text-[11px] font-semibold text-muted-foreground">
                  GST
                </label>
                <NativeSelect id={`${it.id}-t`} value={it.taxPct} disabled={readOnly} onChange={(e) => setItem(it.id, { taxPct: Number(e.target.value) })} className="h-8 pl-2 text-[13px]">
                  {GST_RATES.map((r) => (
                    <option key={r} value={r}>
                      {r}%
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-border pt-2.5 text-[12.5px] sm:pl-8">
              {err ? <span className="font-medium text-danger">{err}</span> : <span className="text-muted-foreground tabular-nums">{a.discount ? `${formatINR(a.gross, { decimals: true })} − ${formatINR(a.discount, { decimals: true })} discount` : `${it.qty} × ${formatINR(it.rate, { decimals: true })}`}</span>}
              <span className="font-semibold tabular-nums">
                {formatINR(a.taxable, { decimals: true })} <span className="font-normal text-muted-foreground">+ {it.taxPct}% GST</span>
              </span>
            </div>
          </div>
        )
      })}
      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => add()}>
            <Plus /> Add line item
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <ListPlus /> From template
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              <DropdownMenuLabel>Common items</DropdownMenuLabel>
              {templates.map((t) => (
                <DropdownMenuItem key={t.description} onSelect={() => add(t)}>
                  <span className="flex-1">{t.description}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    ₹{t.rate.toLocaleString('en-IN')}/{t.unit}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  )
}

export function ChargesEditor({ doc, onChange, readOnly }: { doc: CommercialDoc; onChange: (patch: Partial<CommercialDoc>) => void; readOnly?: boolean }) {
  const setCharge = (id: string, patch: Partial<ExtraCharge>) => onChange({ charges: doc.charges.map((c) => (c.id === id ? { ...c, ...patch } : c)) })
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_7.5rem_5.5rem] items-end gap-2">
        <p className="pb-2 text-[13px] font-semibold">Transportation</p>
        <NumberCell label="Amount (₹)" value={doc.transport} readOnly={readOnly} onChange={(transport) => onChange({ transport })} />
        <div className="grid gap-1">
          <label htmlFor="tr-tax" className="text-[11px] font-semibold text-muted-foreground">
            GST
          </label>
          <NativeSelect id="tr-tax" value={doc.transportTaxPct} disabled={readOnly} onChange={(e) => onChange({ transportTaxPct: Number(e.target.value) })} className="h-8 pl-2 text-[13px]">
            {GST_RATES.map((r) => (
              <option key={r} value={r}>
                {r}%
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      {doc.charges.map((c) => (
        <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_7.5rem_5.5rem_auto] items-end gap-2">
          <div className="grid gap-1">
            <label htmlFor={`${c.id}-l`} className="text-[11px] font-semibold text-muted-foreground">
              Charge
            </label>
            <Input id={`${c.id}-l`} value={c.label} readOnly={readOnly} onChange={(e) => setCharge(c.id, { label: e.target.value })} placeholder="e.g. Third-party inspection" className="h-8" />
          </div>
          <NumberCell label="Amount (₹)" value={c.amount} readOnly={readOnly} onChange={(amount) => setCharge(c.id, { amount })} />
          <div className="grid gap-1">
            <label htmlFor={`${c.id}-t`} className="text-[11px] font-semibold text-muted-foreground">
              GST
            </label>
            <NativeSelect id={`${c.id}-t`} value={c.taxPct} disabled={readOnly} onChange={(e) => setCharge(c.id, { taxPct: Number(e.target.value) })} className="h-8 pl-2 text-[13px]">
              {GST_RATES.map((r) => (
                <option key={r} value={r}>
                  {r}%
                </option>
              ))}
            </NativeSelect>
          </div>
          {!readOnly && (
            <Button variant="subtle" size="icon-sm" onClick={() => onChange({ charges: doc.charges.filter((x) => x.id !== c.id) })} aria-label="Remove charge" className="hover:text-danger">
              <Trash2 />
            </Button>
          )}
        </div>
      ))}
      {!readOnly && (
        <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => onChange({ charges: [...doc.charges, { id: uid('ch'), label: '', amount: 0, taxPct: 18 }] })}>
          <Plus /> Additional charge
        </Button>
      )}
    </div>
  )
}

export function TotalsSummary({ totals }: { totals: Totals }) {
  const rows: [string, number, string?][] = [
    ['Subtotal', totals.subtotal],
    ...(totals.discount ? ([['Discount', -totals.discount]] as [string, number][]) : []),
    ...(totals.charges ? ([['Transport & charges', totals.charges]] as [string, number][]) : []),
    ['Taxable value', totals.taxable, 'font-semibold'],
    ...(totals.interstate ? ([['IGST', totals.igst]] as [string, number][]) : ([['CGST', totals.cgst], ['SGST', totals.sgst]] as [string, number][])),
    ...(totals.roundOff ? ([['Round off', totals.roundOff]] as [string, number][]) : []),
  ]
  return (
    <dl className="grid gap-0 text-[13px]">
      {rows.map(([k, v, cls]) => (
        <div key={k} className={cn('flex justify-between gap-4 border-b border-border py-2', cls)}>
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="tabular-nums">{formatINR(v, { decimals: true })}</dd>
        </div>
      ))}
      <div className="mt-2 flex items-baseline justify-between gap-4 rounded-md bg-foreground px-3 py-2.5 text-background">
        <dt className="text-[12px] font-semibold tracking-wide uppercase">Grand total</dt>
        <dd className="font-display text-xl font-semibold tabular-nums">{formatINR(totals.grandTotal)}</dd>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{totals.interstate ? 'Inter-state supply: IGST applies.' : 'Intra-state supply (Madhya Pradesh): CGST + SGST apply.'}</p>
    </dl>
  )
}

export function TermsEditor({ terms, onChange, readOnly }: { terms: string[]; onChange: (t: string[]) => void; readOnly?: boolean }) {
  const [text, setText] = React.useState(terms.join('\n'))
  React.useEffect(() => setText(terms.join('\n')), [terms])
  return (
    <div className="grid gap-1.5">
      <label htmlFor="terms" className="text-[13px] font-semibold">
        Terms & conditions
      </label>
      <Textarea id="terms" rows={7} value={text} readOnly={readOnly} onChange={(e) => setText(e.target.value)} onBlur={() => onChange(text.split('\n').map((t) => t.trim()).filter(Boolean))} className="text-[13px]" />
      <p className="text-xs text-muted-foreground">One term per line. Defaults come from Company Settings.</p>
    </div>
  )
}
