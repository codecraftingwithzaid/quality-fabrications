import { Link } from 'react-router'
import { SearchX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, EmptyState } from '@/components/ui/surface'
import { useAdminTitle } from '@/lib/seo'

export default function AdminNotFound() {
  useAdminTitle('Not found')
  return (
    <Card>
      <EmptyState
        icon={<SearchX />}
        title="We couldn’t find that record"
        description="It may have been deleted, or the link is out of date. Demo data can also be reset from Company Settings."
        action={
          <Button asChild variant="outline">
            <Link to="/admin">Back to dashboard</Link>
          </Button>
        }
        className="py-24"
      />
    </Card>
  )
}
