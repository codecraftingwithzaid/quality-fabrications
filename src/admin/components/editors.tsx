import * as React from 'react'
import { ArrowLeft, ArrowRight, Check, ImagePlus, Images, Plus, Star, Trash2, Upload, X } from 'lucide-react'
import type { KeyValue, MediaSrc } from '@/data/types'
import { Img, photoUrl } from '@/components/media/img'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Tooltip } from '@/components/ui/menu'
import { photos } from '@/lib/photos'
import { cn } from '@/lib/utils'

/** Reads an image file and downsizes it to keep browser storage small. */
export async function fileToDataUrl(file: File, maxSize = 1600, quality = 0.8): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = url
    })
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', quality)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function PhotoPicker({ open, onOpenChange, onPick, multiple }: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (keys: string[]) => void; multiple?: boolean }) {
  const [selected, setSelected] = React.useState<string[]>([])
  React.useEffect(() => {
    if (open) setSelected([])
  }, [open])
  const keys = Object.keys(photos)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle>Photo library</DialogTitle>
          <DialogDescription>Stock photography bundled with the prototype. Replace with your own project photographs before launch.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {keys.map((k) => {
              const on = selected.includes(k)
              return (
                <li key={k}>
                  <button
                    type="button"
                    onClick={() => setSelected((s) => (multiple ? (on ? s.filter((x) => x !== k) : [...s, k]) : [k]))}
                    aria-pressed={on}
                    className={cn('group relative block w-full overflow-hidden rounded-md outline-none ring-offset-2 ring-offset-popover focus-visible:ring-2 focus-visible:ring-ring', on && 'ring-2 ring-primary')}
                  >
                    <img src={photoUrl(k)} alt={photos[k as keyof typeof photos].alt} loading="lazy" className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    {on && (
                      <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </DialogBody>
        <DialogFooter>
          <p className="mr-auto text-[13px] text-muted-foreground">{selected.length} selected</p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!selected.length}
            onClick={() => {
              onPick(selected)
              onOpenChange(false)
            }}
          >
            Use {selected.length > 1 ? `${selected.length} photos` : 'photo'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Multiple images with upload, library picking, ordering and cover selection. */
export function ImageManager({ images, onChange, max = 12 }: { images: MediaSrc[]; onChange: (imgs: MediaSrc[]) => void; max?: number }) {
  const fileRef = React.useRef<HTMLInputElement>(null)
  const [picker, setPicker] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string>()
  const move = (i: number, d: -1 | 1) => {
    const next = [...images]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    onChange(next)
  }
  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    setError(undefined)
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'))
    if (list.length < files.length) setError('Only image files can be added here.')
    if (images.length + list.length > max) {
      setError(`Up to ${max} images per item.`)
      list.splice(max - images.length)
    }
    setBusy(true)
    try {
      const urls = await Promise.all(list.map((f) => fileToDataUrl(f)))
      onChange([...images, ...urls])
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="grid gap-3">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((src, i) => (
          <li key={`${src.slice(0, 40)}-${i}`} className="group relative overflow-hidden rounded-md border border-border bg-muted">
            <Img src={src} alt="" sizes="200px" wrapperClassName="aspect-[4/3]" />
            {i === 0 && (
              <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-sm bg-primary px-1.5 py-0.5 text-[10.5px] font-bold text-primary-foreground">
                <Star className="size-3" /> Cover
              </span>
            )}
            <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent p-1.5 pt-6 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
              <div className="flex gap-1">
                <Tooltip content="Move left">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid size-7 place-items-center rounded bg-black/55 text-white disabled:opacity-40" aria-label="Move image left">
                    <ArrowLeft className="size-3.5" />
                  </button>
                </Tooltip>
                <Tooltip content="Move right">
                  <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} className="grid size-7 place-items-center rounded bg-black/55 text-white disabled:opacity-40" aria-label="Move image right">
                    <ArrowRight className="size-3.5" />
                  </button>
                </Tooltip>
                {i > 0 && (
                  <Tooltip content="Make cover">
                    <button type="button" onClick={() => onChange([src, ...images.filter((_, j) => j !== i)])} className="grid size-7 place-items-center rounded bg-black/55 text-white" aria-label="Use as cover image">
                      <Star className="size-3.5" />
                    </button>
                  </Tooltip>
                )}
              </div>
              <Tooltip content="Remove">
                <button type="button" onClick={() => onChange(images.filter((_, j) => j !== i))} className="grid size-7 place-items-center rounded bg-black/55 text-white hover:bg-red-600" aria-label="Remove image">
                  <Trash2 className="size-3.5" />
                </button>
              </Tooltip>
            </div>
          </li>
        ))}
        {images.length < max && (
          <li>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                void upload(e.dataTransfer.files)
              }}
              className="grid aspect-[4/3] w-full place-items-center rounded-md border border-dashed border-border-strong text-center text-[12.5px] text-muted-foreground transition-colors hover:border-primary hover:bg-primary-soft/40 hover:text-foreground"
            >
              <span className="grid justify-items-center gap-1.5">
                <ImagePlus className="size-5" />
                {busy ? 'Processing…' : 'Drop or upload'}
              </span>
            </button>
          </li>
        )}
      </ul>
      <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" aria-label="Upload images" onChange={(e) => { void upload(e.target.files); e.target.value = '' }} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} loading={busy}>
          <Upload /> Upload images
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setPicker(true)}>
          <Images /> Photo library
        </Button>
        <p className="text-xs text-muted-foreground">First image is the cover. Uploads are resized to 1600 px.</p>
      </div>
      {error && <p className="text-xs font-medium text-danger">{error}</p>}
      <PhotoPicker open={picker} onOpenChange={setPicker} multiple onPick={(keys) => onChange([...images, ...keys].slice(0, max))} />
    </div>
  )
}

export function TagInput({ value, onChange, placeholder = 'Type and press Enter', label }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; label: string }) {
  const [draft, setDraft] = React.useState('')
  const add = () => {
    const v = draft.trim()
    if (v && !value.includes(v)) onChange([...value, v])
    setDraft('')
  }
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-1.5">
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-sm bg-secondary py-1 pr-1 pl-2 text-[12.5px] font-medium">
            {t}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} className="grid size-5 place-items-center rounded text-muted-foreground hover:bg-hover hover:text-foreground" aria-label={`Remove ${t}`}>
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          aria-label={label}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder={placeholder}
        />
        <Button type="button" variant="outline" onClick={add} disabled={!draft.trim()}>
          Add
        </Button>
      </div>
    </div>
  )
}

export function KeyValueEditor({ value, onChange, keyLabel = 'Label', valueLabel = 'Value' }: { value: KeyValue[]; onChange: (v: KeyValue[]) => void; keyLabel?: string; valueLabel?: string }) {
  return (
    <div className="grid gap-2">
      {value.map((kv, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] gap-2">
          <Input aria-label={`${keyLabel} ${i + 1}`} value={kv.label} placeholder={keyLabel} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
          <Input aria-label={`${valueLabel} ${i + 1}`} value={kv.value} placeholder={valueLabel} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
          <Button type="button" variant="subtle" size="icon" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Remove row" className="hover:text-danger">
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => onChange([...value, { label: '', value: '' }])}>
        <Plus /> Add row
      </Button>
    </div>
  )
}

export function StringListEditor({ value, onChange, placeholder, addLabel = 'Add item', multiline }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; addLabel?: string; multiline?: boolean }) {
  return (
    <div className="grid gap-2">
      {value.map((v, i) => (
        <div key={i} className="flex gap-2">
          <span className="mt-2.5 w-5 shrink-0 text-right text-xs font-semibold text-muted-foreground tabular-nums">{i + 1}</span>
          {multiline ? (
            <textarea aria-label={`Item ${i + 1}`} value={v} rows={2} placeholder={placeholder} onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} className="min-h-16 w-full rounded-md border border-input bg-card px-3 py-2 text-sm leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20" />
          ) : (
            <Input aria-label={`Item ${i + 1}`} value={v} placeholder={placeholder} onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} />
          )}
          <Button type="button" variant="subtle" size="icon" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Remove item" className="shrink-0 hover:text-danger">
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => onChange([...value, ''])}>
        <Plus /> {addLabel}
      </Button>
    </div>
  )
}

export function SaveBar({ dirty, onSave, onReset, label = 'Save changes' }: { dirty: boolean; onSave: () => void; onReset: () => void; label?: string }) {
  if (!dirty) return null
  return (
    <div className="sticky bottom-3 z-10 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-popover/95 px-4 py-3 shadow-overlay backdrop-blur">
      <p className="text-[13px] font-semibold">You have unsaved changes</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onReset}>
          Discard
        </Button>
        <Button size="sm" onClick={onSave}>
          {label}
        </Button>
      </div>
    </div>
  )
}
