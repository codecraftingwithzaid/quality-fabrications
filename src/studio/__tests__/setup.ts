/** Minimal browser globals for store tests running in Node. */
class MemoryStorage {
  private map = new Map<string, string>()
  get length() {
    return this.map.size
  }
  clear() {
    this.map.clear()
  }
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v))
  }
  removeItem(k: string) {
    this.map.delete(k)
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null
  }
}
const g = globalThis as unknown as Record<string, unknown>
if (!g.localStorage || typeof (g.localStorage as Storage).setItem !== 'function') g.localStorage = new MemoryStorage()
if (!g.window) g.window = g
if (typeof (g.window as Window).dispatchEvent !== 'function') (g.window as unknown as Record<string, unknown>).dispatchEvent = () => true
if (typeof (g.window as Window).matchMedia !== 'function') (g.window as unknown as Record<string, unknown>).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
