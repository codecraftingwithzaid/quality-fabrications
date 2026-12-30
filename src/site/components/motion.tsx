import * as React from 'react'
import { animate, m as motion, useInView, useReducedMotion, useScroll, useTransform, type Variants } from 'motion/react'
import { cn } from '@/lib/utils'
import { Img } from '@/components/media/img'

export const EASE = [0.22, 1, 0.36, 1] as const

const revealVariants: Variants = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE } },
}

/** Fades content up once when it scrolls into view. Transform-free when reduced motion is on. */
export function Reveal({ children, className, delay = 0, as = 'div', amount = 0.2 }: { children: React.ReactNode; className?: string; delay?: number; as?: 'div' | 'section' | 'li' | 'article' | 'header'; amount?: number }) {
  const reduce = useReducedMotion()
  const Comp = motion[as]
  return (
    <Comp
      className={className}
      initial={reduce ? { opacity: 0 } : 'hidden'}
      whileInView={reduce ? { opacity: 1 } : 'show'}
      viewport={{ once: true, amount }}
      variants={revealVariants}
      transition={{ delay }}
    >
      {children}
    </Comp>
  )
}

/** Staggers direct children (wrap each child in <RevealItem>). */
export function RevealGroup({ children, className, stagger = 0.08, as = 'div' }: { children: React.ReactNode; className?: string; stagger?: number; as?: 'div' | 'ul' | 'ol' }) {
  const Comp = motion[as]
  return (
    <Comp className={className} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }} variants={{ hidden: {}, show: { transition: { staggerChildren: stagger } } }}>
      {children}
    </Comp>
  )
}

export function RevealItem({ children, className, as = 'div' }: { children: React.ReactNode; className?: string; as?: 'div' | 'li' | 'article' }) {
  const reduce = useReducedMotion()
  const Comp = motion[as]
  return (
    <Comp className={className} variants={reduce ? { hidden: { opacity: 0 }, show: { opacity: 1 } } : revealVariants}>
      {children}
    </Comp>
  )
}

/** Headline lines that slide up from a mask. */
export function MaskLines({ lines, className, lineClassName, delay = 0.1, animateOnView = false }: { lines: React.ReactNode[]; className?: string; lineClassName?: string | ((i: number) => string); delay?: number; animateOnView?: boolean }) {
  const reduce = useReducedMotion()
  const trigger = animateOnView ? { whileInView: 'show', viewport: { once: true, amount: 0.4 } } : { animate: 'show' }
  return (
    <motion.span className={cn('block', className)} initial="hidden" {...trigger} variants={{ hidden: {}, show: { transition: { staggerChildren: 0.09, delayChildren: delay } } }}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-[0.06em] -mb-[0.06em]">
          <motion.span
            className={cn('block', typeof lineClassName === 'function' ? lineClassName(i) : lineClassName)}
            variants={reduce ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.4 } } } : { hidden: { y: '105%' }, show: { y: '0%', transition: { duration: 1.05, ease: EASE } } }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </motion.span>
  )
}

/** Photo with gentle scroll parallax inside a cropping frame. */
export function ParallaxImg({ src, alt, className, imgClassName, sizes, priority, focal, strength = 9 }: { src: string; alt?: string; className?: string; imgClassName?: string; sizes?: string; priority?: boolean; focal?: string; strength?: number }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [`-${strength}%`, `${strength}%`])
  return (
    <div ref={ref} className={cn('relative overflow-hidden', className)}>
      <motion.div className="absolute -inset-y-[12%] inset-x-0" style={reduce ? undefined : { y }}>
        <Img src={src} alt={alt} sizes={sizes} priority={priority} focal={focal} wrapperClassName="size-full" className={imgClassName} />
      </motion.div>
    </div>
  )
}

/** Number that counts up the first time it scrolls into view. */
const defaultFormat = (n: number) => Math.round(n).toLocaleString('en-IN')

export function CountUp({ value, className, format = defaultFormat }: { value: number; className?: string; format?: (n: number) => string }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const reduce = useReducedMotion()
  const formatRef = React.useRef(format)
  formatRef.current = format
  const [display, setDisplay] = React.useState(() => format(reduce ? value : 0))
  React.useEffect(() => {
    if (!inView) return
    if (reduce) {
      setDisplay(formatRef.current(value))
      return
    }
    const controls = animate(0, value, { duration: 1.8, ease: EASE, onUpdate: (v) => setDisplay(formatRef.current(v)) })
    return () => controls.stop()
  }, [inView, value, reduce])
  return (
    <span ref={ref} className={className} aria-label={format(value)}>
      <span aria-hidden>{display}</span>
    </span>
  )
}
