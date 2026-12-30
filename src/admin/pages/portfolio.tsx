import * as React from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ExternalLink, Images, Plus, Star } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Img } from '@/components/media/img'
import { Card, EmptyState } from '@/components/ui/surface'
import { relativeTime } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { PageHeader } from '../components/bits'
import { SearchField, StatusTabs, Toolbar } from '../components/filters'

type Tab = 'all' | 'published' | 'draft' | 'featured'

export default function PortfolioPage() {
  useAdminTitle('Portfolio')
  const navigate = useNavigate()
  const portfolio = useContent((s) => s.portfolio)
  const patch = useContent((s) => s.patchProject)
  const [tab, setTab] = React.useState<Tab>('all')
  const [q, setQ] = React.useState('')
  const list = [...portfolio]
    .sort((a, b) => a.order - b.order)
    .filter((p) => (tab === 'all' ? true : tab === 'published' ? p.published : tab === 'draft' ? !p.published : p.featured))
    .filter((p) => !q.trim() || [p.title, p.category, p.location].some((v) => v.toLowerCase().includes(q.trim().toLowerCase())))
  const featuredCount = portfolio.filter((p) => p.featured && p.published).length

  return (
    <>
      <PageHeader
        title="Portfolio"
        description="Projects shown on the public website. Changes appear on the site immediately."
        actions={
          <>
            <Button asChild variant="outline">
              <a href="/projects" target="_blank" rel="noreferrer">
                <ExternalLink /> View on website
              </a>
            </Button>
            <Button onClick={() => navigate('/admin/portfolio/new')}>
              <Plus /> Add project
            </Button>
          </>
        }
      />
      <Card className="mb-4">
        <StatusTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'all', label: 'All', count: portfolio.length },
            { value: 'published', label: 'Published', count: portfolio.filter((p) => p.published).length },
            { value: 'draft', label: 'Unpublished', count: portfolio.filter((p) => !p.published).length },
            { value: 'featured', label: 'Featured', count: portfolio.filter((p) => p.featured).length },
          ]}
        />
        <Toolbar className="border-t">
          <SearchField value={q} onChange={setQ} placeholder="Search title, category, location…" />
          <p className="text-[13px] text-muted-foreground sm:ml-auto">
            Homepage shows up to 4 featured projects · <span className="font-semibold text-foreground">{featuredCount} featured</span>
          </p>
        </Toolbar>
      </Card>

      {list.length === 0 ? (
        <Card>
          <EmptyState icon={<Images />} title="No projects here" description="Add a project to show it on the website." action={<Button size="sm" onClick={() => navigate('/admin/portfolio/new')}><Plus /> Add project</Button>} />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <li key={p.id}>
              <Card className="group flex h-full flex-col overflow-hidden">
                <Link to={`/admin/portfolio/${p.id}`} className="relative block">
                  <Img src={p.images[0] ?? 'factory-hall'} alt="" sizes="(min-width: 1280px) 30vw, 50vw" wrapperClassName="aspect-[16/10]" className="transition-transform duration-700 group-hover:scale-[1.03]" />
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    {p.featured && (
                      <Badge tone="accent" size="sm" className="bg-primary text-primary-foreground">
                        <Star /> Featured
                      </Badge>
                    )}
                    {!p.published && (
                      <Badge tone="neutral" size="sm" className="bg-black/70 text-white">
                        Unpublished
                      </Badge>
                    )}
                    {p.sample && (
                      <Badge tone="neutral" size="sm" className="bg-white/85 text-black">
                        Sample
                      </Badge>
                    )}
                  </div>
                  <span className="absolute right-3 bottom-3 rounded-sm bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">{p.images.length} photos</span>
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <p className="eyebrow text-muted-foreground">{p.category}</p>
                  <Link to={`/admin/portfolio/${p.id}`} className="mt-1 font-display text-[17px] leading-snug font-semibold tracking-tight hover:underline">
                    {p.title}
                  </Link>
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    {p.location} · {p.year}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3 text-[13px]">
                    <label className="flex items-center gap-2 font-semibold">
                      <Switch
                        checked={p.published}
                        onCheckedChange={(v) => {
                          patch(p.id, { published: v, featured: v ? p.featured : false })
                          toast.success(v ? `“${p.title}” is live on the website` : `“${p.title}” hidden from the website`)
                        }}
                      />
                      Published
                    </label>
                    <label className={cn('flex items-center gap-2 font-semibold', !p.published && 'opacity-50')}>
                      <Switch
                        checked={p.featured}
                        disabled={!p.published}
                        onCheckedChange={(v) => {
                          patch(p.id, { featured: v })
                          toast.success(v ? 'Added to homepage featured projects' : 'Removed from featured projects')
                        }}
                      />
                      Featured
                    </label>
                  </div>
                  <p className="mt-2 text-[11.5px] text-subtle-foreground">Updated {relativeTime(p.updatedAt)}</p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
