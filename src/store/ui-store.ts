import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { persistentStorage, STORE_KEYS } from './storage'

export type ThemePreference = 'light' | 'dark' | 'system'

interface UiState {
  theme: ThemePreference
  sidebarCollapsed: boolean
  enquiryView: 'table' | 'board'
  session: { userId: string; signedInAt: string } | null
  setTheme: (theme: ThemePreference) => void
  toggleSidebar: () => void
  setEnquiryView: (view: 'table' | 'board') => void
  signIn: (userId: string) => void
  signOut: () => void
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      theme: 'system',
      sidebarCollapsed: false,
      enquiryView: 'table',
      session: null,
      setTheme: (theme) => set({ theme }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setEnquiryView: (enquiryView) => set({ enquiryView }),
      signIn: (userId) => set({ session: { userId, signedInAt: new Date().toISOString() } }),
      signOut: () => set({ session: null }),
    }),
    { name: STORE_KEYS.ui, version: 1, storage: persistentStorage },
  ),
)

export function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref !== 'system') return pref
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}
