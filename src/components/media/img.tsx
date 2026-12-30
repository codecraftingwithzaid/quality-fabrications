import * as React from 'react'
import { photos, type PhotoKey } from '@/lib/photos'
import { cn } from '@/lib/utils'

export function isPhotoKey(src: string): src is PhotoKey {
  return src in photos
}

/** srcset for a stock photo key; uploaded images (data:/blob:/https) are used as-is. */
export function photoSources(src: string) {
  if (!isPhotoKey(src)) return { src, srcSet: undefined, alt: '', color: '#2a2c30', ratio: 1.5 }
  const p = photos[src]
  const widths = p.large ? [800, 1600, 2400] : [800, 1600]
  return {
    src: `/images/${src}-1600.webp`,
    srcSet: widths.map((w) => `/images/${src}-${w}.webp ${w}w`).join(', '),
    alt: p.alt,
    color: p.color,
    ratio: p.ratio,
  }
}

export function photoUrl(src: string, width: 800 | 1600 = 800) {
  return isPhotoKey(src) ? `/images/${src}-${width}.webp` : src
}

interface ImgProps extends Omit<React.ComponentProps<'img'>, 'src'> {
  src: string
  /** CSS `sizes` hint, e.g. "(min-width: 1024px) 50vw, 100vw". */
  sizes?: string
  priority?: boolean
  /** object-position focal point, e.g. "50% 30%". */
  focal?: string
  /** Wraps the image in a sized container that fades the photo in on load. */
  fill?: boolean
  wrapperClassName?: string
}

/**
 * Responsive photograph with srcset, intrinsic placeholder colour,
 * lazy loading by default and a soft fade-in once decoded.
 */
export function Img({ src, alt, sizes = '100vw', priority, focal, className, fill = true, wrapperClassName, style, ...props }: ImgProps) {
  const s = photoSources(src)
  const [loaded, setLoaded] = React.useState(false)
  const ref = React.useRef<HTMLImageElement>(null)
  React.useEffect(() => {
    if (ref.current?.complete) setLoaded(true)
  }, [src])

  const img = (
    <img
      ref={ref}
      src={s.src}
      srcSet={s.srcSet}
      sizes={s.srcSet ? sizes : undefined}
      alt={alt ?? s.alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : undefined}
      onLoad={() => setLoaded(true)}
      draggable={false}
      className={cn(fill && 'absolute inset-0 size-full object-cover', 'transition-opacity duration-700 ease-out', loaded ? 'opacity-100' : 'opacity-0', className)}
      style={{ objectPosition: focal, ...style }}
      {...props}
    />
  )
  if (!fill) return img
  return (
    <div className={cn('relative overflow-hidden', wrapperClassName)} style={{ backgroundColor: s.color }}>
      {img}
    </div>
  )
}
