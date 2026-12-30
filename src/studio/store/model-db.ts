import type { DesignModel } from '../model/types'

/**
 * IndexedDB storage for model data and generated files (localStorage is too small).
 * Keys: `work:<project>` working copy · `ver:<project>:<n>` checkpoints · `rev:<project>:<n>` immutable
 * revision snapshots · files `att:<id>` attachments · `dlv:<id>:<n>` deliverable files.
 * Falls back to memory when IndexedDB is unavailable (private mode, tests) and reports it.
 */
const DB_NAME = 'qf-studio-db'
const DB_VERSION = 1
type StoreName = 'models' | 'files'

export interface StoredModel {
  model: DesignModel
  savedAt: string
  savedBy?: string
}
export interface StoredFile {
  blob: Blob
  name: string
  mime: string
  size: number
  createdAt: string
}

const memory: Record<StoreName, Map<string, unknown>> = { models: new Map(), files: new Map() }
let dbPromise: Promise<IDBDatabase> | null = null
export const persistentDbAvailable = () => typeof indexedDB !== 'undefined'

function open(): Promise<IDBDatabase> {
  if (!dbPromise)
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        for (const s of ['models', 'files'] as const) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s)
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => {
        dbPromise = null
        reject(req.error ?? new Error('IndexedDB could not be opened'))
      }
    })
  return dbPromise
}

async function run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  if (!persistentDbAvailable()) {
    const m = memory[store]
    const fake = {
      get: (k: string) => m.get(k),
      put: (v: unknown, k: string) => void m.set(k, v),
      delete: (k: string) => void m.delete(k),
      getAllKeys: () => [...m.keys()],
    }
    return fn(fake as unknown as IDBObjectStore) as unknown as T
  }
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode)
    const req = fn(t.objectStore(store))
    t.oncomplete = () => resolve(req.result as T)
    t.onerror = () => reject(t.error ?? req.error ?? new Error('Storage error'))
    t.onabort = () => reject(t.error ?? new Error('Storage transaction aborted (the browser may be out of space)'))
  })
}

export const modelDb = {
  get: (key: string) => run<StoredModel | undefined>('models', 'readonly', (s) => s.get(key)),
  put: (key: string, value: StoredModel) => run<void>('models', 'readwrite', (s) => s.put(value, key)),
  delete: (key: string) => run<void>('models', 'readwrite', (s) => s.delete(key)),
  keys: async (prefix: string) => ((await run<IDBValidKey[]>('models', 'readonly', (s) => s.getAllKeys())) ?? []).map(String).filter((k) => k.startsWith(prefix)),
  /** Revision snapshots are write-once. */
  async putSnapshot(key: string, value: StoredModel) {
    if (await modelDb.get(key)) throw new Error('This revision snapshot already exists and cannot be overwritten.')
    await modelDb.put(key, value)
  },
}

export const fileDb = {
  get: (key: string) => run<StoredFile | undefined>('files', 'readonly', (s) => s.get(key)),
  put: (key: string, value: StoredFile) => run<void>('files', 'readwrite', (s) => s.put(value, key)),
  delete: (key: string) => run<void>('files', 'readwrite', (s) => s.delete(key)),
}

export const workKey = (projectId: string) => `work:${projectId}`
export const versionKey = (projectId: string, n: number) => `ver:${projectId}:${n}`
export const revisionKey = (projectId: string, index: number) => `rev:${projectId}:${index}`

/* Emergency recovery copy (synchronous, survives a crash before the debounced autosave runs). */
const RECOVERY = 'qf-studio-recovery:'
export function writeRecovery(projectId: string, model: DesignModel) {
  try {
    localStorage.setItem(RECOVERY + projectId, JSON.stringify({ at: new Date().toISOString(), model }))
    return true
  } catch {
    return false
  }
}
export function readRecovery(projectId: string): { at: string; model: unknown } | null {
  try {
    const raw = localStorage.getItem(RECOVERY + projectId)
    return raw ? (JSON.parse(raw) as { at: string; model: unknown }) : null
  } catch {
    return null
  }
}
export function clearRecovery(projectId: string) {
  try {
    localStorage.removeItem(RECOVERY + projectId)
  } catch {
    /* ignore */
  }
}

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.()
    return e ? { usage: e.usage ?? 0, quota: e.quota ?? 0 } : null
  } catch {
    return null
  }
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
