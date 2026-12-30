import * as React from 'react'
import { createPortal } from 'react-dom'
import type { Client, CommercialDoc, CompanyProfile } from '@/data/types'
import { LogoMark } from '@/components/brand/logo'
import { formatDate } from '@/lib/dates'
import { computeTotals, isInterstate, lineAmounts } from '@/lib/finance'
import { amountInWords, cn, formatNumber } from '@/lib/utils'
import { stateName } from './client-form'

const money = (n: number) => formatNumber(n, 2)

export interface DocumentMeta {
  kind: 'quotation' | 'invoice'
  number: string
  date: string
  secondDate: { label: string; value: string }
  revision?: number
  subject?: string
  references: { label: string; value: string }[]
  preparedBy?: string
  terms: string[]
  notes?: string
  paid?: number
  status?: string
}

/**
 * A4 commercial document (794 × 1123 px at 96 dpi). Colours are fixed so the
 * printout and PDF look identical in light and dark admin themes.
 */
export function CommercialDocument({ doc, client, company, meta }: { doc: CommercialDoc; client?: Client; company: CompanyProfile; meta: DocumentMeta }) {
  const interstate = isInterstate(client)
  const totals = computeTotals(doc, interstate)
  const isInvoice = meta.kind === 'invoice'
  const title = isInvoice ? 'Tax Invoice' : 'Quotation'
  const balance = meta.paid !== undefined ? Math.max(0, totals.grandTotal - meta.paid) : undefined

  return (
    <article className="print-page relative w-[794px] bg-white font-sans text-[11.5px] leading-[1.5] text-[#17181a] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]" aria-label={`${title} ${meta.number}`}>
      <div className="h-[6px] bg-[#b4541c]" />
      <div className="px-[46px] pt-[30px] pb-[26px]">
        {/* Letterhead */}
        <header className="flex items-start justify-between gap-8">
          <div className="flex gap-3.5">
            <LogoMark className="size-[46px]" />
            <div>
              <p className="font-display text-[17px] leading-none font-semibold tracking-[0.18em] uppercase">{company.name}</p>
              <p className="mt-1.5 max-w-[300px] text-[10.5px] leading-snug text-[#5f5d58]">
                {company.address.line1}, {company.address.city}, {company.address.state} {company.address.pincode}
              </p>
              <p className="mt-1 text-[10.5px] text-[#5f5d58]">
                {company.phone} · {company.email}
              </p>
              <p className="mt-1 text-[10.5px] font-semibold tabular-nums">
                GSTIN {company.gstin} <span className="font-normal text-[#5f5d58]">· PAN {company.pan}</span>
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-display text-[26px] leading-none font-semibold tracking-[-0.01em] text-[#b4541c] uppercase">{title}</p>
            {meta.status && <p className="mt-2 inline-block border border-[#d8d3ca] px-2 py-0.5 font-display text-[9.5px] tracking-[0.14em] text-[#5f5d58] uppercase">{meta.status}</p>}
          </div>
        </header>

        <dl className="mt-6 grid grid-cols-4 border-y border-[#17181a] text-[10.5px]">
          {[
            [isInvoice ? 'Invoice no.' : 'Quotation no.', meta.number],
            [isInvoice ? 'Invoice date' : 'Date', formatDate(meta.date)],
            [meta.secondDate.label, formatDate(meta.secondDate.value)],
            ['Place of supply', client ? `${stateName(client.billing.stateCode) || client.billing.state} (${client.billing.stateCode})` : '—'],
          ].map(([k, v], i) => (
            <div key={k} className={cn('px-3 py-2.5', i > 0 && 'border-l border-[#e2ded6]', i === 0 && 'pl-0')}>
              <dt className="font-display text-[8.5px] tracking-[0.16em] text-[#77736b] uppercase">{k}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>

        {/* Parties */}
        <section className="mt-5 grid grid-cols-2 gap-8">
          <div>
            <p className="font-display text-[8.5px] tracking-[0.16em] text-[#77736b] uppercase">{isInvoice ? 'Billed to' : 'Prepared for'}</p>
            {client ? (
              <div className="mt-1.5">
                <p className="text-[13px] font-semibold">{client.company}</p>
                <p className="text-[#5f5d58]">
                  Kind attn: {client.contactName}
                  {client.designation ? `, ${client.designation}` : ''}
                </p>
                <p className="text-[#5f5d58]">
                  {[client.billing.line1, client.billing.line2].filter(Boolean).join(', ')}
                  <br />
                  {client.billing.city}, {client.billing.state} {client.billing.pincode}
                </p>
                {client.gstin && <p className="mt-1 font-semibold tabular-nums">GSTIN {client.gstin}</p>}
              </div>
            ) : (
              <p className="mt-1.5 text-[#a19c92] italic">Select a client</p>
            )}
          </div>
          <div>
            <p className="font-display text-[8.5px] tracking-[0.16em] text-[#77736b] uppercase">{isInvoice ? 'Shipped to' : 'Delivery location'}</p>
            {client ? (
              <p className="mt-1.5 text-[#5f5d58]">
                {[client.shipping.line1, client.shipping.line2].filter(Boolean).join(', ') || client.billing.line1}
                <br />
                {client.shipping.city}, {client.shipping.state} {client.shipping.pincode}
              </p>
            ) : (
              <p className="mt-1.5 text-[#a19c92]">—</p>
            )}
            {meta.references.length > 0 && (
              <dl className="mt-3 grid gap-0.5 text-[10.5px]">
                {meta.references.map((r) => (
                  <div key={r.label} className="flex gap-2">
                    <dt className="text-[#77736b]">{r.label}:</dt>
                    <dd className="font-semibold tabular-nums">{r.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>

        {meta.subject && (
          <p className="mt-5 border-l-2 border-[#b4541c] bg-[#f7f4ef] px-3 py-2 text-[12px]">
            <span className="font-display text-[8.5px] tracking-[0.16em] text-[#77736b] uppercase">Subject&nbsp;&nbsp;</span>
            <span className="font-semibold">{meta.subject}</span>
          </p>
        )}

        {/* Line items */}
        <table className="mt-5 w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-[#17181a] text-left text-white">
              {['#', 'Description & specification', 'HSN/SAC', 'Qty', 'Unit', 'Rate', 'Disc.', 'Amount'].map((h, i) => (
                <th key={h} className={cn('px-2 py-2 font-display text-[8.5px] font-medium tracking-[0.14em] uppercase', i === 0 && 'w-7 pl-2.5', i >= 3 && 'text-right', i === 4 && 'text-left', i === 7 && 'pr-2.5')}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {doc.items.map((it, i) => {
              const a = lineAmounts(it)
              return (
                <tr key={it.id} className="border-b border-[#e2ded6] align-top [break-inside:avoid]">
                  <td className="py-2.5 pl-2.5 text-[#77736b] tabular-nums">{i + 1}</td>
                  <td className="px-2 py-2.5">
                    <p className="font-semibold">{it.description || <span className="text-[#a19c92] italic">Item description</span>}</p>
                    {it.specification && <p className="mt-0.5 text-[10.5px] leading-snug text-[#5f5d58]">{it.specification}</p>}
                  </td>
                  <td className="px-2 py-2.5 text-right text-[#5f5d58] tabular-nums">{it.hsn}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{formatNumber(it.qty, it.qty % 1 ? 2 : 0)}</td>
                  <td className="px-2 py-2.5 text-[#5f5d58]">{it.unit}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{money(it.rate)}</td>
                  <td className="px-2 py-2.5 text-right text-[#5f5d58] tabular-nums">{it.discountPct ? `${it.discountPct}%` : '—'}</td>
                  <td className="py-2.5 pr-2.5 pl-2 text-right font-semibold tabular-nums">{money(a.taxable)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* Totals */}
        <section className="mt-4 grid grid-cols-[1fr_270px] gap-8 [break-inside:avoid]">
          <div className="grid content-start gap-4">
            <div>
              <p className="font-display text-[8.5px] tracking-[0.16em] text-[#77736b] uppercase">Amount in words</p>
              <p className="mt-1 font-semibold">{amountInWords(totals.grandTotal)}</p>
            </div>
            <table className="w-full border-collapse text-[10px]">
              <thead>
                <tr className="border-b border-[#17181a] text-left">
                  {['GST rate', 'Taxable value', ...(interstate ? ['IGST'] : ['CGST', 'SGST']), 'Total tax'].map((h) => (
                    <th key={h} className="py-1 pr-2 font-display text-[8px] font-medium tracking-[0.14em] text-[#77736b] uppercase last:text-right">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {totals.taxGroups.map((g) => (
                  <tr key={g.rate} className="border-b border-[#e2ded6]">
                    <td className="py-1 pr-2 tabular-nums">{g.rate}%</td>
                    <td className="py-1 pr-2 tabular-nums">{money(g.taxable)}</td>
                    {interstate ? (
                      <td className="py-1 pr-2 tabular-nums">{money(g.tax)}</td>
                    ) : (
                      <>
                        <td className="py-1 pr-2 tabular-nums">{money(g.tax / 2)}</td>
                        <td className="py-1 pr-2 tabular-nums">{money(g.tax / 2)}</td>
                      </>
                    )}
                    <td className="py-1 text-right tabular-nums">{money(g.tax)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="text-[11px]">
            {[
              ['Subtotal', money(totals.subtotal)],
              ...(totals.discount ? [['Discount', `− ${money(totals.discount)}`]] : []),
              ...(doc.transport ? [['Transportation', money(doc.transport)]] : []),
              ...doc.charges.filter((c) => c.amount).map((c) => [c.label || 'Additional charge', money(c.amount)]),
              ['Taxable value', money(totals.taxable)],
              ...(interstate ? [[`IGST`, money(totals.igst)]] : [[`CGST`, money(totals.cgst)], [`SGST`, money(totals.sgst)]]),
              ...(totals.roundOff ? [['Round off', money(totals.roundOff)]] : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-[#efebe4] py-1.5">
                <dt className="text-[#5f5d58]">{k}</dt>
                <dd className="tabular-nums">{v}</dd>
              </div>
            ))}
            <div className="mt-2 flex items-baseline justify-between gap-4 bg-[#17181a] px-3 py-2.5 text-white">
              <dt className="font-display text-[9px] tracking-[0.16em] uppercase">Grand total</dt>
              <dd className="font-display text-[17px] font-semibold tabular-nums">₹ {money(totals.grandTotal)}</dd>
            </div>
            {balance !== undefined && meta.paid! > 0 && (
              <>
                <div className="flex justify-between gap-4 border-b border-[#efebe4] py-1.5">
                  <dt className="text-[#5f5d58]">Amount received</dt>
                  <dd className="tabular-nums">− {money(meta.paid!)}</dd>
                </div>
                <div className="flex justify-between gap-4 py-1.5 font-semibold text-[#b4541c]">
                  <dt>Balance due</dt>
                  <dd className="tabular-nums">₹ {money(balance)}</dd>
                </div>
              </>
            )}
          </dl>
        </section>

        {/* Terms, bank, signature */}
        <section className="mt-6 grid grid-cols-[1fr_230px] gap-8 border-t border-[#e2ded6] pt-4 [break-inside:avoid]">
          <div>
            <p className="font-display text-[8.5px] tracking-[0.16em] text-[#77736b] uppercase">Terms & conditions</p>
            <ol className="mt-1.5 grid gap-1 text-[10px] leading-snug text-[#3e3c38]">
              {meta.terms.filter(Boolean).map((t, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-[#a19c92] tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
            {meta.notes && (
              <p className="mt-3 text-[10px] leading-snug text-[#3e3c38]">
                <span className="font-semibold">Note: </span>
                {meta.notes}
              </p>
            )}
            {isInvoice && (
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-0.5 rounded-[2px] bg-[#f7f4ef] px-3 py-2 text-[10px]">
                <p className="col-span-2 font-display text-[8px] tracking-[0.16em] text-[#77736b] uppercase">Bank details for payment</p>
                <p>
                  <span className="text-[#77736b]">Bank:</span> {company.bank.name}
                </p>
                <p>
                  <span className="text-[#77736b]">A/c:</span> <span className="tabular-nums">{company.bank.account}</span>
                </p>
                <p>
                  <span className="text-[#77736b]">IFSC:</span> <span className="tabular-nums">{company.bank.ifsc}</span>
                </p>
                <p>
                  <span className="text-[#77736b]">Branch:</span> {company.bank.branch}
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-col justify-between text-right">
            <p className="text-[10.5px] font-semibold">For {company.name}</p>
            <div className="mt-12 border-t border-[#17181a] pt-1.5">
              <p className="text-[11px] font-semibold">{company.signatory.name}</p>
              <p className="text-[10px] text-[#5f5d58]">{company.signatory.designation} · Authorised signatory</p>
            </div>
          </div>
        </section>

        {/* Engineering title block */}
        <footer className="mt-6 grid grid-cols-[1.2fr_1.6fr_0.6fr_1fr_0.7fr] border border-[#17181a] text-[9px] [break-inside:avoid]">
          {[
            ['Document', title],
            ['Number', meta.number],
            ['Rev.', String(meta.revision ?? 1).padStart(2, '0')],
            ['Prepared by', meta.preparedBy ?? company.signatory.name],
            ['Issued', formatDate(meta.date)],
          ].map(([k, v], i) => (
            <div key={k} className={cn('px-2 py-1.5', i > 0 && 'border-l border-[#17181a]')}>
              <p className="font-display text-[7.5px] tracking-[0.16em] text-[#77736b] uppercase">{k}</p>
              <p className="mt-0.5 truncate font-display font-semibold tabular-nums">{v}</p>
            </div>
          ))}
        </footer>
        <p className="mt-2 text-center text-[9px] text-[#a19c92]">This is a computer-generated document. Subject to Indore jurisdiction.</p>
      </div>
    </article>
  )
}

/** Fits the fixed-width A4 document into any container width. */
export function ScaledDocument({ children, className, maxScale = 1 }: { children: React.ReactNode; className?: string; maxScale?: number }) {
  const outer = React.useRef<HTMLDivElement>(null)
  const inner = React.useRef<HTMLDivElement>(null)
  const [scale, setScale] = React.useState(0.6)
  const [height, setHeight] = React.useState(1123)
  React.useLayoutEffect(() => {
    const o = outer.current
    const i = inner.current
    if (!o || !i) return
    const ro = new ResizeObserver(() => {
      setScale(Math.min(maxScale, o.clientWidth / 794))
      setHeight(i.offsetHeight)
    })
    ro.observe(o)
    ro.observe(i)
    return () => ro.disconnect()
  }, [maxScale])
  return (
    <div ref={outer} className={cn('w-full overflow-hidden shadow-[0_1px_2px_rgb(0_0_0/0.06),0_18px_40px_-18px_rgb(0_0_0/0.25)]', className)} style={{ height: height * scale }}>
      <div ref={inner} className="origin-top-left" style={{ width: 794, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  )
}

/** Renders a node into #print-root and opens the browser print dialog (Save as PDF). */
export function usePrint() {
  const [node, setNode] = React.useState<{ el: React.ReactNode; title: string } | null>(null)
  React.useEffect(() => {
    if (!node) return
    const previous = document.title
    document.title = node.title
    const done = () => {
      document.title = previous
      setNode(null)
    }
    window.addEventListener('afterprint', done, { once: true })
    const t = window.setTimeout(() => window.print(), 250)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('afterprint', done)
    }
  }, [node])
  let root = typeof document !== 'undefined' ? document.getElementById('print-root') : null
  if (!root && typeof document !== 'undefined') {
    root = document.createElement('div')
    root.id = 'print-root'
    document.body.appendChild(root)
  }
  const portal = node && root ? createPortal(node.el, root) : null
  return { print: (el: React.ReactNode, title: string) => setNode({ el, title: title.replace(/\//g, '-') }), portal }
}
