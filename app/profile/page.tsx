import Market from '@/components/Market'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import MobileNav from '@/components/MobileNav'
import ProfileClient from './ProfileClient'
import Link from 'next/link'
import type { Metadata } from 'next'
import type { Property } from '@/lib/supabase/types'
import { hideOwnerContact } from '@/lib/property-privacy'

export const metadata: Metadata = { title: 'My Profile' }

export default async function ProfilePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?redirect=/profile')

  const [
    { data: profile },
    { data: enquiries },
    { data: savedRaw },
  ] = await Promise.all([
    supabase.from('profiles').select('full_name, email, phone, whatsapp_number, avatar_url, role, verification_status, signup_role, expert_registered').eq('id', user.id).single(),
    supabase.from('leads').select('id, name, status, created_at, vip_pass_id, visit_date, project_name, properties(title)').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
    supabase.from('saved_properties').select('property_id, properties(*)').eq('user_id', user.id).order('created_at', { ascending: false }),
  ])

  if (user?.email === 'tellitorg1@gmail.com') redirect('/admin')
  if (profile?.expert_registered === true && profile.signup_role!=='customer') redirect('/expert')

  const enquiriesTyped = (enquiries || []).map(e => ({
    id: e.id as string,
    name: e.name as string,
    status: e.status as string,
    created_at: e.created_at as string,
    propertyTitle: Array.isArray(e.properties)
      ? (e.properties[0] as { title: string } | null)?.title ?? null
      : (e.properties as { title: string } | null)?.title ?? null,
  }))

  const savedProperties = (savedRaw || []).map(r => {
    const prop = Array.isArray(r.properties) ? r.properties[0] : r.properties
    return prop ? hideOwnerContact(prop as Property) : null
  }).filter(Boolean) as Property[]

  return (
    <>
      <Market mode="customer" saved={savedProperties.length} enquiries={enquiriesTyped.length}><ProfileClient
          userId={user.id}
          email={user.email || ''}
          fullName={profile?.full_name || null}
          phone={profile?.phone || null}
          whatsappNumber={profile?.whatsapp_number || null}
          avatarUrl={profile?.avatar_url || null}
          role={profile?.role || 'buyer'}
          verificationStatus={profile?.verification_status || 'none'}
          enquiries={enquiriesTyped}
          savedProperties={savedProperties}
        />
      </Market>
    </>
  )
}
