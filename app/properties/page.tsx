import Link from 'next/link'
﻿import { createClient } from '@/lib/supabase/server'
import PropertyShelf from '@/components/PropertyShelf'
import Navbar from '@/components/Navbar'
import MobileNav from '@/components/MobileNav'
import BannerAd from '@/components/BannerAd'
import PropertiesClient from './PropertiesClient'
import type { Property } from '@/lib/supabase/types'
import { pageMetadata, SITE_DESCRIPTION } from '@/lib/seo'
import { hideOwnerContact } from '@/lib/property-privacy'

export const metadata = pageMetadata('Discover Premium Properties Across India', SITE_DESCRIPTION, '/properties')

export default async function PropertiesPage({ searchParams }: { searchParams: Promise<{ intent?: string; tag?: string; search?: string; bhk?: string; budget?: string; buyer?: string; builder?: string; city?: string; type?: string }> }) {
  const { intent, tag, search, bhk, budget, buyer, builder, city, type } = await searchParams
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
      <Navbar /><PropertyShelf/>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-28 md:pb-12">
        <div className="mb-7">
          <div className="mb-4 flex flex-wrap gap-4 font-semibold underline"><Link href="/requirement">Post Property Requirement</Link><Link href="/agreement">Online E-Stamp Rent Agreement @ ₹799</Link><Link href="/owner">List for free</Link></div><nav className="mb-4 flex gap-4"><Link className={intent!=="rent"?"font-bold text-orange-600":""} href="/properties">Buy</Link><Link className={intent==="rent"?"font-bold text-orange-600":""} href="/properties?intent=rent">Rent · ₹25,000+/month</Link></nav><h1 className="font-heading text-3xl font-800 text-[#111827]">Browse Properties</h1>
          <p className="text-[#6B7280] text-sm mt-1">{intent==='rent'?'Monthly rent from ₹25,000':'Showing ₹1.5 Cr+ by default. Choose a budget to explore other price ranges.'}</p>
        </div>
        <div className="mb-6">
          <BannerAd position="properties_top" />
        </div>
        {error ? <p role="alert">Properties could not be loaded. Please refresh and try again.</p> : <PropertiesClient key={intent} rental={intent==="rent"} properties={(properties || []).filter(p=>intent==='rent'?p.listing_intent==='rent'&&p.monthly_rent>=25000:p.listing_intent!=='rent').map(p => hideOwnerContact({...p,is_featured:p.is_featured||Date.parse(p.featured_until)>Date.now()} as Property))} userId={user?.id} initialTag={tag || ''} initialSearch={search || ''} initialBhk={bhk || ''} initialBudget={budget || ''} initialBuyer={buyer || 'all'} initialBuilder={builder} initialCity={city} initialType={type} />}
      </main>
      <MobileNav />
    </>
  )
}
