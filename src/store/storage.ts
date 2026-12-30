import { createJSONStorage, type StateStorage } from 'zustand/middleware'

export const STORAGE_ERROR_EVENT = 'qf:storage-error'

/** localStorage wrapper that reports quota errors instead of throwing inside the store. */
const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return localStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value)
    } catch (error) {
      window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT, { detail: { name, error } }))
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name)
    } catch {
      /* ignore */
    }
  },
}

export const persistentStorage = createJSONStorage(() => safeLocalStorage)

export const STORE_KEYS = { content: 'qf-content', business: 'qf-business', ui: 'qf-ui' } as const
