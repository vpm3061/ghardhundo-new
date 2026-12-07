import { createClient } from '@/lib/supabase/server'
import Navbar from '@/components/Navbar'
import MobileNav from '@/components/MobileNav'
import BannerAd from '@/components/BannerAd'
import PropertiesClient from './PropertiesClient'
import type { Property } from '@/lib/supabase/types'
import { pageMetadata, SITE_DESCRIPTION } from '@/lib/seo'
import { hideOwnerContact } from '@/lib/property-privacy'

export const metadata = pageMetadata('Discover Premium Properties Across India', SITE_DESCRIPTION, '/properties')

export default async function PropertiesPage({ searchParams }: { searchParams: Promise<{ tag?: string; search?: string; bhk?: string; budget?: string; buyer?: string; builder?: string; city?: string; type?: string }> }) {
  const { tag, search, bhk, budget, buyer, builder, city, type } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: properties, error } = await supabase
    .from('properties')
    .select('*')
    .eq('is_active', true)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false })

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-28 md:pb-12">
        <div className="mb-7">
          <h1 className="font-heading text-3xl font-800 text-[#111827]">Browse Properties</h1>
          <p className="text-[#6B7280] text-sm mt-1">Find an active listing that fits your requirements</p>
        </div>
        <div className="mb-6">
          <BannerAd position="properties_top" />
        </div>
        {error ? <p role="alert">Properties could not be loaded. Please refresh and try again.</p> : <PropertiesClient properties={(properties || []).map(p => hideOwnerContact(p as Property))} userId={user?.id} initialTag={tag || ''} initialSearch={search || ''} initialBhk={bhk || ''} initialBudget={budget || ''} initialBuyer={buyer || 'all'} initialBuilder={builder} initialCity={city} initialType={type} />}
      </main>
      <MobileNav />
    </>
  )
}
