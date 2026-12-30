import * as React from 'react'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Download, FileImage, FileText, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, NativeSelect } from '@/components/ui/input'
import { usePrint } from '@/admin/components/document'
import { cn } from '@/lib/utils'
import { defaultSheets } from '../model/defaults'
import { generate } from '../model/generate'
import { scaleLabel, STANDARD_SCALES } from '../model/units'
import { VIEW_KEYS, SHEET_SIZES, type DesignModel, type SheetDef, type SheetLayout, type SheetViewport } from '../model/types'
import { VIEW_LABELS } from '../model/views'
import { downloadBlob } from '../store/model-db'
import { useStudio } from '../store/studio-store'
import type { DrawingProject, WatermarkMode } from '../types'
import { composeSheetInput } from './compose'
import { toPdf, toPng, toSvg, type Drawing } from './display'
import { buildSheets } from './layout'

const SLOTS: Record<SheetLayout, number> = { '1': 1, '2h': 2, '2v': 2, '3': 3, '4': 4 }
const LAYOUT_LABEL: Record<SheetLayout, string> = { '1': 'Single view', '2h': 'Two side by side', '2v': 'Two stacked', '3': 'One large + two', '4': 'Four (2 × 2)' }
const inline = (d: Drawing) => toSvg(d).replace(/^<\?xml[^>]*>\s*/, '')
const vid = () => `vp-${Math.random().toString(36).slice(2, 9)}`

export function DrawingSetDialog({ open, onOpenChange, project, model, watermark, revisionId, editable, onSheetsChange, heading }: { open: boolean; onOpenChange: (o: boolean) => void; project: DrawingProject; model: DesignModel; watermark: WatermarkMode; revisionId?: string; editable?: boolean; onSheetsChange?: (sheets: SheetDef[]) => void; heading: string }) {
  const packages = useStudio((s) => s.packages)
  const settings = useStudio((s) => s.settings)
  const [active, setActive] = React.useState(0)
  const [busy, setBusy] = React.useState<string | null>(null)
  const gen = React.useMemo(() => (open ? generate(model) : null), [model, open])
  const drawings = React.useMemo(() => (gen ? buildSheets(composeSheetInput({ project, model, gen, watermark, revisionId })) : []), [gen, project, model, watermark, revisionId])
  const { print, portal } = usePrint()
  const sheets = model.sheets
  const sheet = sheets[Math.min(active, sheets.length - 1)]
  const d = drawings[Math.min(active, drawings.length - 1)]
  const svg = React.useMemo(() => (d ? inline(d) : ''), [d])
  const base = `${project.number.replace(/[\\/:*?"<>|]+/g, '-')}`
  const edit = (fn: (s: SheetDef[]) => SheetDef[]) => editable && onSheetsChange?.(fn(structuredClone(sheets)))
  const patchSheet = (p: Partial<SheetDef>) => edit((all) => all.map((s, i) => (i === active ? { ...s, ...p } : s)))
  const setLayout = (layout: SheetLayout) =>
    patchSheet({ layout, viewports: Array.from({ length: SLOTS[layout] }, (_, i) => sheet?.viewports[i] ?? { id: vid(), kind: 'view', view: 'front', scale: 0 }) })
  const patchVp = (i: number, p: Partial<SheetViewport>) => patchSheet({ viewports: sheet!.viewports.map((v, j) => (j === i ? { ...v, ...p } : v)) })

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label)
    try {
      await fn()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `${label} failed`)
    } finally {
      setBusy(null)
    }
  }
  const pdf = () => run('PDF', async () => downloadBlob(await toPdf(drawings, { title: `${project.number} ${project.title}`, author: useStudio.getState().settings.watermark.lines[0] ?? '', subject: watermark === 'preview' ? 'Concept preview — not for construction' : 'Drawing set' }), `${base}-drawings${watermark === 'preview' ? '-preview' : ''}.pdf`))
  const png = () => run('PNG', async () => d && downloadBlob(await toPng(d, 200), `${base}-${sheet!.number}.png`))
  const svgDl = () => d && downloadBlob(new Blob([toSvg(d)], { type: 'image/svg+xml' }), `${base}-${sheet!.number}.svg`)
  const doPrint = () =>
    print(
      <div>
        <style>{[...new Set(drawings.map((x) => `${x.w}x${x.h}`))].map((k) => `@page qf${k} { size: ${k.split('x')[0]}mm ${k.split('x')[1]}mm; margin: 0 }`).join('\n') + '\n.qf-sheet{break-after:page;overflow:hidden}.qf-sheet svg{display:block;width:100%;height:100%}'}</style>
        {drawings.map((x, i) => (
          <div key={i} className="qf-sheet" style={{ width: `${x.w}mm`, height: `${x.h}mm`, ['page' as string]: `qf${x.w}x${x.h}` }} dangerouslySetInnerHTML={{ __html: inline(x) }} />
        ))}
      </div>,
      `${project.number} drawings`,
    )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="full" className="h-[min(92dvh,60rem)]" aria-describedby="drawing-set-desc">
        <div className="flex items-center gap-3 border-b border-border px-5 py-3.5 pr-14">
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate">{heading}</DialogTitle>
            <DialogDescription id="drawing-set-desc" className="text-[12.5px]">
              {sheets.length} sheet{sheets.length === 1 ? '' : 's'} · vector output · {watermark === 'preview' ? 'watermarked concept preview' : watermark === 'company' ? 'company mark only' : 'no watermark'}
            </DialogDescription>
          </div>
          <Badge tone={watermark === 'preview' ? 'warning' : 'success'} size="sm" className="max-sm:hidden">
            {watermark === 'preview' ? 'Watermark applied' : 'Released set'}
          </Badge>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" onClick={pdf} loading={busy === 'PDF'} disabled={!!busy || !drawings.length}>
              <FileText /> PDF
            </Button>
            <Button size="sm" variant="outline" onClick={svgDl} disabled={!d}>
              <Download /> SVG
            </Button>
            <Button size="sm" variant="outline" onClick={png} loading={busy === 'PNG'} disabled={!!busy || !d}>
              <FileImage /> PNG
            </Button>
            <Button size="sm" variant="outline" onClick={doPrint} disabled={!drawings.length}>
              <Printer /> Print
            </Button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 max-md:flex-col">
          <aside className="thin-scrollbar flex w-full shrink-0 flex-col gap-3 overflow-y-auto border-border p-3 max-md:max-h-56 max-md:border-b md:w-72 md:border-r">
            <ol className="grid gap-1">
              {sheets.map((s, i) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setActive(i)} aria-current={i === active} className={cn('flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12.5px] transition-colors', i === active ? 'bg-primary-soft text-primary-soft-foreground' : 'hover:bg-hover')}>
                    <span className="font-semibold tabular-nums">{s.number}</span>
                    <span className="min-w-0 flex-1 truncate">{s.title}</span>
                    <span className="text-[11px] text-muted-foreground">{s.size}</span>
                  </button>
                </li>
              ))}
            </ol>
            {editable && sheet && (
              <div className="grid gap-2 border-t border-border pt-3">
                <label className="grid gap-1 text-[11.5px] font-semibold text-muted-foreground">
                  Sheet title
                  <Input key={sheet.id} defaultValue={sheet.title} onBlur={(e) => e.target.value.trim() && e.target.value !== sheet.title && patchSheet({ title: e.target.value.trim() })} className="h-8 text-[13px]" />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="grid gap-1 text-[11.5px] font-semibold text-muted-foreground">
                    Size
                    <NativeSelect value={sheet.size} onChange={(e) => patchSheet({ size: e.target.value as SheetDef['size'] })} className="h-8 text-[12.5px]">
                      {SHEET_SIZES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </NativeSelect>
                  </label>
                  <label className="grid gap-1 text-[11.5px] font-semibold text-muted-foreground">
                    Orientation
                    <NativeSelect value={sheet.orientation} onChange={(e) => patchSheet({ orientation: e.target.value as SheetDef['orientation'] })} className="h-8 text-[12.5px]">
                      <option value="landscape">Landscape</option>
                      <option value="portrait">Portrait</option>
                    </NativeSelect>
                  </label>
                </div>
                <label className="grid gap-1 text-[11.5px] font-semibold text-muted-foreground">
                  Layout
                  <NativeSelect value={sheet.layout} onChange={(e) => setLayout(e.target.value as SheetLayout)} className="h-8 text-[12.5px]">
                    {(Object.keys(SLOTS) as SheetLayout[]).map((l) => (
                      <option key={l} value={l}>
                        {LAYOUT_LABEL[l]}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                {sheet.viewports.map((vp, i) => (
                  <div key={vp.id} className="grid gap-1.5 rounded-md border border-border p-2">
                    <span className="text-[11px] font-semibold text-muted-foreground">Viewport {i + 1}</span>
                    <NativeSelect value={vp.kind === 'view' ? `view:${vp.view}` : vp.kind} onChange={(e) => (e.target.value.startsWith('view:') ? patchVp(i, { kind: 'view', view: e.target.value.slice(5) as SheetViewport['view'] }) : patchVp(i, { kind: e.target.value as SheetViewport['kind'], view: undefined }))} className="h-8 text-[12.5px]" aria-label={`Viewport ${i + 1} content`}>
                      {VIEW_KEYS.map((v) => (
                        <option key={v} value={`view:${v}`}>
                          {VIEW_LABELS[v]}
                        </option>
                      ))}
                      <option value="illustration">Isometric illustration</option>
                      <option value="schedule">Component schedule</option>
                      <option value="notes">General notes</option>
                      <option value="index">Drawing index</option>
                    </NativeSelect>
                    {vp.kind === 'view' && (
                      <NativeSelect value={vp.scale} onChange={(e) => patchVp(i, { scale: Number(e.target.value) })} className="h-8 text-[12.5px]" aria-label={`Viewport ${i + 1} scale`}>
                        <option value={0}>Auto (largest that fits)</option>
                        {STANDARD_SCALES.filter((s) => s >= 5).map((s) => (
                          <option key={s} value={s}>
                            {scaleLabel(s)}
                          </option>
                        ))}
                      </NativeSelect>
                    )}
                  </div>
                ))}
                <div className="flex flex-wrap gap-1.5">
                  <Button size="xs" variant="outline" onClick={() => { edit((all) => [...all, { id: `sh-${Date.now()}`, number: `S-${String(all.length + 1).padStart(2, '0')}`, title: 'New sheet', size: settings.defaultSheetSize, orientation: 'landscape', layout: '1', viewports: [{ id: vid(), kind: 'view', view: 'front', scale: 0 }] }]); setActive(sheets.length) }}>
                    <Plus /> Sheet
                  </Button>
                  <Button size="icon-xs" variant="ghost" aria-label="Move sheet up" disabled={active === 0} onClick={() => { edit((all) => { const a = [...all]; [a[active - 1], a[active]] = [a[active]!, a[active - 1]!]; return renumber(a) }); setActive(active - 1) }}>
                    <ArrowUp />
                  </Button>
                  <Button size="icon-xs" variant="ghost" aria-label="Move sheet down" disabled={active >= sheets.length - 1} onClick={() => { edit((all) => { const a = [...all]; [a[active + 1], a[active]] = [a[active]!, a[active + 1]!]; return renumber(a) }); setActive(active + 1) }}>
                    <ArrowDown />
                  </Button>
                  <Button size="icon-xs" variant="ghost" aria-label="Delete sheet" disabled={sheets.length <= 1} onClick={() => { edit((all) => renumber(all.filter((_, i) => i !== active))); setActive(Math.max(0, active - 1)) }}>
                    <Trash2 />
                  </Button>
                </div>
                <label className="grid gap-1 text-[11.5px] font-semibold text-muted-foreground">
                  <span className="flex items-center gap-1"><RotateCcw className="size-3" aria-hidden /> Rebuild sheets for a package</span>
                  <NativeSelect value="" onChange={(e) => { const p = packages.find((x) => x.id === e.target.value); if (p) { edit(() => defaultSheets(p.sheetSize, p.views, p.illustrations)); setActive(0); toast.success(`Sheets set up for ${p.name}`) } }} className="h-8 text-[12.5px]">
                    <option value="">Choose a package…</option>
                    {packages.filter((p) => p.status === 'active').map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              </div>
            )}
          </aside>
          <div className="relative min-h-0 min-w-0 flex-1 overflow-auto bg-muted/60 p-4 sm:p-6">
            {svg ? (
              <div className="mx-auto w-full max-w-[1400px] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.08),0_20px_40px_-20px_rgb(0_0_0/0.35)] [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label={`Preview of sheet ${sheet?.number} ${sheet?.title}`} dangerouslySetInnerHTML={{ __html: svg }} />
            ) : (
              <p className="text-[13px] text-muted-foreground">No sheets.</p>
            )}
            {busy && <p className="absolute top-3 right-4 rounded bg-popover px-2 py-1 text-[12px] shadow-card" role="status">Generating {busy}…</p>}
          </div>
        </div>
        {portal}
      </DialogContent>
    </Dialog>
  )
}

function renumber(sheets: SheetDef[]) {
  return sheets.map((s, i) => ({ ...s, number: `S-${String(i + 1).padStart(2, '0')}` }))
}
