import type { Property } from '@/lib/supabase/types'
import { buyerProfile } from '@/lib/property-personas'

export default function BuyerBadge({ property }: { property: Property }) {
  const { badge } = buyerProfile(property)
  if (!badge) return null
  return <span className="inline-flex self-start max-w-full items-start gap-1.5 rounded-2xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900">
    <span aria-hidden="true" className="shrink-0">🎯</span><span className="min-w-0 break-words">{badge}</span>
  </span>
}
