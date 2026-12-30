import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { pageMetadata, SITE_URL, SITE_DESCRIPTION, jsonLd } from '@/lib/seo'

export const metadata = pageMetadata('Curated Luxury Properties & High-Yield Commercial Spaces — Guided Like Family.', SITE_DESCRIPTION, '/')
import { GoogleButton } from '@/components/GoogleEntry'
import Navbar from '@/components/Navbar'
import ZeroSpamBadge from '@/components/ZeroSpamBadge'
import MobileNav from '@/components/MobileNav'
import PropertyCard from '@/components/PropertyCard'
import AIQuestionnaire from '@/components/AIQuestionnaire'
import BannerAd from '@/components/BannerAd'
import type { Property } from '@/lib/supabase/types'
import { hideOwnerContact } from '@/lib/property-privacy'
import DiscoverySearch from '@/components/DiscoverySearch'

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const userId = user?.id ?? null

  const { data: cityRows } = await supabase.from('properties').select('city').eq('is_active', true)
  const { data: properties, error: propertiesError } = await supabase
    .from('properties')
    .select('*')
    .eq('is_active', true)
    .gte('price_min',15000000).or('listing_intent.is.null,listing_intent.eq.sale')

    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false })

  const savedIds=new Set<string>(user?(await supabase.from('saved_properties').select('property_id').eq('user_id',user.id)).data?.map(row=>row.property_id)||[]:[])
  const now=Date.now()
  const promoted=(p:{featured_until?:string})=>Number(Date.parse(p.featured_until||'')>now)
  properties?.sort((a,b)=>promoted(b)-promoted(a))

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "Orenzaa", url: SITE_URL, logo: `${SITE_URL}/icon-512.png` },
          { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Orenzaa", url: SITE_URL, description: SITE_DESCRIPTION, publisher: { "@id": `${SITE_URL}/#organization` } },
        ],
      }) }} />
      <Navbar />

      <div className="max-w-5xl mx-auto px-6 pt-6">
        <BannerAd position="home_top" />
      </div>

      {/* Hero */}
      <section className="bg-white pt-5 pb-5 px-4">
        <div className="max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-full px-4 py-1.5 text-sm text-orange-600 font-medium mb-3">
            <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
            Buy from ₹1.5 Cr · Rent from ₹25,000/month
          </div>
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-heading font-800 text-[#111827] leading-tight mb-3">
            Curated Luxury Properties &amp; High-Yield Commercial Spaces <span className="text-orange-500">— Guided Like Family.</span>
          </h1>
          <p className="text-sm sm:text-lg text-[#6B7280] max-w-2xl mx-auto mb-3 leading-relaxed">
            Verified Residential Villas, Prime Commercial SCOs &amp; High-Ticket Rentals — Backed by Hand-Holding Care &amp; Zero-Spam Privacy.
          </p>
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 px-5 py-4 text-left text-white"><div><h2 className="font-bold text-amber-300">Earn by Sharing Properties</h2><p className="mt-1 text-sm">Share your catalogue and earn referral rewards. Free to join.</p></div><div className="w-full sm:w-auto">{user?<Link href="/partner" className="block rounded-xl bg-amber-400 px-4 py-3 text-center text-sm font-bold text-slate-950">Open Partner Portal →</Link>:<GoogleButton destination="/partner" label="Join as Seller Partner with Google"/>}<Link className="mt-2 block text-center text-xs font-semibold text-amber-200 underline" href="/earn">How rewards work</Link></div></div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-6 pb-6"><ZeroSpamBadge /></div>
      {/* Search bar */}
      <section className="bg-[#FAFAF9] py-4 px-4 border-y border-[#E5E7EB]">
        <div className="max-w-4xl mx-auto">
          <DiscoverySearch cities={(cityRows || []).map(p => p.city).filter(Boolean)} />
        </div>
      </section>

      {/* Featured Properties */}
      <section className="bg-white py-6 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-end justify-between mb-4">
            <div>
              <p className="text-sm font-medium text-[#FB923C] mb-2">Featured Listings</p>
              <h2 className="text-xl sm:text-3xl font-heading font-800 text-[#111827]">Handpicked for You</h2>
            </div>
            <Link href="/properties" className="text-sm text-[#FB923C] font-medium hover:underline">View all →</Link>
          </div>
          {propertiesError ? <p role="alert">Properties could not be loaded. Please refresh and try again.</p> : properties && properties.length > 0 ? (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {(properties as Property[]).slice(0,6).map(raw => {
                const p = hideOwnerContact({...raw,is_featured:raw.is_featured||!!promoted(raw)})
                return <PropertyCard key={p.id} property={p} userId={userId ?? undefined} savedIds={savedIds} />
              })}
            </div>
          ) : (
            <div className="text-center py-20 bg-[#FAFAF9] rounded-2xl border border-[#E5E7EB]">
              <div className="text-5xl mb-4">🏗️</div>
              <h3 className="font-heading text-xl font-700 mb-2 text-[#111827]">Properties Coming Soon</h3>
              <p className="text-[#6B7280] text-sm">We're adding new properties daily. Check back soon!</p>
            </div>
          )}
        </div>
      </section>

      {/* Stats */}
      <section className="bg-white py-16 px-6">
        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            { num: 'Private', label: 'Buyer Contact Details' },
            { num: 'Clear', label: 'Property Cost Estimates' },
            { num: 'Saved', label: 'Favourite properties' },
            { num: 'Local', label: 'Property Assistance' },
          ].map(stat => (
            <div key={stat.label}>
              <p className="text-4xl font-heading font-800 text-[#111827]">{stat.num}</p>
              <p className="text-sm text-[#6B7280] mt-1">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* AI Questionnaire */}
      <section className="bg-[#FAFAF9] py-12 px-6 border-y border-[#E5E7EB]">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-8">
            <p className="text-sm font-medium text-[#FB923C] mb-2">Property Requirements</p>
            <h2 className="text-3xl font-heading font-800 text-[#111827]">Post Property Requirement</h2>
            <p className="text-[#6B7280] mt-2 text-sm">Choose your property needs and get a callback.</p>
          </div>
          <AIQuestionnaire userId={userId} />
        </div>
      </section>

      {/* How it works */}
      <section className="bg-[#FAFAF9] py-16 px-6 border-y border-[#E5E7EB]">
        <div className="max-w-5xl mx-auto text-center mb-12">
          <h2 className="text-3xl font-heading font-800 text-[#111827]">How Orenzaa Works</h2>
          <p className="text-[#6B7280] mt-3">Simple. Transparent. Smart.</p>
        </div>
        <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-8">
          {[
            { step: '01', icon: '🤖', title: 'Tell us your requirement', desc: 'Share your contact details, answer three questions and choose your callback.' },
            { step: '02', icon: '🏠', title: 'Get a price sheet', desc: 'Request a callback without signing in.' },
            { step: '03', icon: '✅', title: 'Review & Decide', desc: 'Review the property documents and final written quote before you decide.' },
          ].map(item => (
            <div key={item.step} className="bg-white border border-[#E5E7EB] rounded-2xl p-8 hover:border-[#FB923C] hover:shadow-lg transition-all">
              <p className="text-xs font-bold text-[#FB923C] mb-4">{item.step}</p>
              <p className="text-3xl mb-4">{item.icon}</p>
              <h3 className="font-heading font-700 text-[#111827] text-lg mb-2">{item.title}</h3>
              <p className="text-sm text-[#6B7280] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-white py-16 px-6">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-heading font-800 text-[#111827] text-center mb-12">What Our Buyers Say</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { name: 'Rahul S.', city: 'Verified Buyer', text: 'Found a premium 3BHK in two weeks. The property matching was spot on.', rating: 5 },
              { name: 'Priya M.', city: 'Verified Buyer', text: 'Zero pressure. The team guided me through the entire process.', rating: 5 },
              { name: 'Amit K.', city: 'Verified Buyer', text: 'The listing details gave me confidence to do my independent checks.', rating: 5 },
            ].map(t => (
              <div key={t.name} className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-sm">
                <div className="flex gap-0.5 mb-4">{'⭐'.repeat(t.rating)}</div>
                <p className="text-[#374151] text-sm leading-relaxed mb-4">&ldquo;{t.text}&rdquo;</p>
                <div>
                  <p className="font-semibold text-[#111827] text-sm">{t.name}</p>
                  <p className="text-xs text-[#9CA3AF]">{t.city}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#111827] text-white py-16 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-4 gap-10 mb-12">
            <div>
              <img src="/orenzaa-brand.svg" alt="ORENZAA ? REAL ESTATE AND PROPTECH" width={270} height={64} className="w-60 max-w-full h-auto bg-white rounded-lg p-2 mb-3" />
              <p className="text-gray-400 text-sm leading-relaxed">Premium PropTech platform for home buyers, builders, agents and investors.</p>
            </div>
            <div>
              <p className="font-semibold text-sm mb-4">Platform</p>
              <div className="space-y-2">
                {[
                  { label: 'Properties', href: '/properties' },
                  { label: 'Trust & Transparency', href: '/trust' },
                  { label: 'Post Property Requirement', href: '/requirement' },{ label:'Online E-Stamp Rent Agreement @ ₹799',href:'/agreement'},
                  { label: 'List Property Free', href: '/owner' },
                ].map(l => (
                  <Link key={l.href} href={l.href} className="block text-gray-400 text-sm hover:text-white transition-colors">{l.label}</Link>
                ))}
              </div>
            </div>
            <div>
              <p className="font-semibold text-sm mb-4">For Professionals</p>
              <div className="space-y-2">
                {[
                  { label: 'Builder Dashboard', href: '/builder' },
                  { label: 'Dealer Dashboard', href: '/expert' },
                  { label: 'List Property Free', href: '/owner' },
                ].map(l => (
                  <Link key={l.href} href={l.href} className="block text-gray-400 text-sm hover:text-white transition-colors">{l.label}</Link>
                ))}
              </div>
            </div>
            <div>
              <p className="font-semibold text-sm mb-4">Contact</p>
              <p className="text-gray-400 text-sm">WhatsApp: +91 96436 93090</p>
              <p className="text-gray-400 text-sm mt-1">hello@orenzaa.com</p>
              <p className="text-gray-400 text-sm mt-4">Private Enquiries · Transparent Estimates</p>
            </div>
          </div>
          <div className="border-t border-gray-800 pt-6 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-gray-500 text-xs">© 2025 Orenzaa. All rights reserved.</p>
            <p className="text-gray-500 text-xs">Requirement-led · Privacy First · Zero Pressure</p>
          </div>
        </div>
      </footer>

      <MobileNav />
    </>
  )
}
