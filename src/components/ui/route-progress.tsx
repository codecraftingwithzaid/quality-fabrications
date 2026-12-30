import * as React from 'react'
import { useNavigation } from 'react-router'
import { cn } from '@/lib/utils'
import { Skeleton } from './surface'

/** Delayed flag so fast navigations don't flash loading UI. */
export function useNavigationLoading(delay = 140) {
  const navigation = useNavigation()
  const loading = navigation.state === 'loading'
  const [show, setShow] = React.useState(false)
  React.useEffect(() => {
    if (!loading) return setShow(false)
    const t = window.setTimeout(() => setShow(true), delay)
    return () => window.clearTimeout(t)
  }, [loading, delay])
  return show
}

/** Thin top bar shown while a lazily loaded route is fetched. */
export function RouteProgress({ className }: { className?: string }) {
  const show = useNavigationLoading()
  return (
    <div aria-hidden className={cn('pointer-events-none fixed inset-x-0 top-0 z-[80] h-0.5 overflow-hidden transition-opacity duration-200', show ? 'opacity-100' : 'opacity-0', className)}>
      <div className="h-full w-1/3 animate-[route-progress_1.1s_ease-in-out_infinite] bg-copper" />
    </div>
  )
}

/** Generic admin page skeleton: header, KPI row and table rows. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading page" className="grid gap-6">
      <div className="grid gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid gap-2 rounded-lg border border-border bg-card p-4">
        <Skeleton className="h-9 w-72 max-w-full" />
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    </div>
  )
}
