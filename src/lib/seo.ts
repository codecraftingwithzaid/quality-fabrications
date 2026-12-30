import { useEffect } from 'react'
import { useContent } from '@/store/content-store'

const SITE_URL = 'https://www.qualityfabrications.in'

function setMeta(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/**
 * Sets the document title, description, Open Graph tags and canonical URL.
 * Values come from SEO metadata managed in Website Management, with page overrides.
 */
export function useSeo(path: string, override?: { title?: string; description?: string; image?: string }) {
  const entry = useContent((s) => s.content.seo.find((x) => x.path === path))
  const title = override?.title ?? entry?.title ?? 'Quality Fabrications'
  const description = override?.description ?? entry?.description ?? ''
  useEffect(() => {
    document.title = title
    setMeta('meta[name="description"]', 'name', 'description', description)
    setMeta('meta[property="og:title"]', 'property', 'og:title', title)
    setMeta('meta[property="og:description"]', 'property', 'og:description', description)
    setMeta('meta[property="og:url"]', 'property', 'og:url', SITE_URL + path)
    if (override?.image) setMeta('meta[property="og:image"]', 'property', 'og:image', override.image)
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }
    canonical.href = SITE_URL + path
  }, [title, description, path, override?.image])
}

/** Admin pages: plain title, no indexing. */
export function useAdminTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Quality Fabrications Admin`
    setMeta('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow')
    return () => {
      document.head.querySelector('meta[name="robots"]')?.remove()
    }
  }, [title])
}
