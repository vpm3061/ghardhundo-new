import { createClient } from '@/lib/supabase/server'
import SocialClient from './SocialClient'

export default async function SocialPage() {
  const db = await createClient()
  const { data } = await db.from('properties').select('id,title,photos').eq('is_active', true).eq('media_review_status', 'approved').order('created_at', { ascending: false })
  return <SocialClient properties={data || []} />
}
