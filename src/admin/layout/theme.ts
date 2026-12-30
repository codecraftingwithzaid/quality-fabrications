import * as React from 'react'
import { resolveTheme, useUi, type ThemePreference } from '@/store/ui-store'

/** Applies the admin palette to <html> while the admin is mounted and follows system changes. */
export function useAdminTheme() {
  const theme = useUi((s) => s.theme)
  const [resolved, setResolved] = React.useState(() => resolveTheme(theme))

  React.useEffect(() => {
    const apply = () => {
      const next = resolveTheme(theme)
      setResolved(next)
      document.documentElement.classList.toggle('dark', next === 'dark')
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#0e0f12' : '#f6f5f2')
    }
    apply()
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])

  React.useEffect(
    () => () => {
      document.documentElement.classList.remove('dark')
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0b0c0e')
    },
    [],
  )
  return resolved
}

/** Switches theme with a cross-fade (View Transitions) or a short colour transition fallback. */
export function useThemeSwitcher() {
  const setTheme = useUi((s) => s.setTheme)
  return React.useCallback(
    (next: ThemePreference) => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
      if (!reduce && doc.startViewTransition) {
        doc.startViewTransition(() => {
          setTheme(next)
          document.documentElement.classList.toggle('dark', resolveTheme(next) === 'dark')
        })
        return
      }
      const root = document.documentElement
      root.classList.add('theme-transition')
      setTheme(next)
      window.setTimeout(() => root.classList.remove('theme-transition'), 320)
    },
    [setTheme],
  )
}
