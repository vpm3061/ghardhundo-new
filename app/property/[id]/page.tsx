import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import PropertyShelf, {Compare} from '@/components/PropertyShelf'
import Navbar from '@/components/Navbar'
import MobileNav from '@/components/MobileNav'
import EMICalculator from '@/components/EMICalculator'
import PriceBreakdown from '@/components/PriceBreakdown'
import NearbyInfo from '@/components/NearbyInfo'
import WhatsAppButton from '@/components/WhatsAppButton'
import PropertyDetailClient from './PropertyDetailClient'
import type { Property } from '@/lib/supabase/types'
import { generatePropertyTags } from '@/lib/property-tags'
import OffersDisplay from '@/components/OffersDisplay'
import HeartButton from '@/components/HeartButton'
import BannerAd from '@/components/BannerAd'
import ViewTracker from './ViewTracker'
import VisitBookingModal from './VisitBookingModal'
import { isUUID } from '@/lib/is-uuid'
import { SITE_URL, jsonLd } from '@/lib/seo'
import { hideOwnerContact } from '@/lib/property-privacy'
import { buyerProfile } from '@/lib/property-personas'
import ProjectReraBadge from '@/components/ProjectReraBadge'
import ProjectVideo from '@/components/ProjectVideo'
import { propertyPath } from '@/lib/property-sharing'

function getInstagramEmbedUrl(value: string | null | undefined) {
  if (!value) return null
  try {
    const url = new URL(value)
    if (!['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(url.hostname)) return null
    const match = url.pathname.match(/^\/(p|reel|tv)\/([A-Za-z0-9_-]+)/)
    return match ? `https://www.instagram.com/${match[1]}/${match[2]}/embed` : null
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  if (!isUUID(id)) return { title: 'Property not found', robots: { index: false } }

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data: property } = await supabase
    .from('properties')
    .select('id, title, locality, sector, city, price_min, monthly_rent, bhk, rera_number, description, photos, property_category, property_pillar, listing_intent, property_subtype')
    .eq('id', id)
    .eq('is_active', true)
    .single()

  if (!property) return { title: 'Property not found', robots: { index: false } }

  const priceText = property.listing_intent === 'rent' || property.property_category === 'rental'
    ? property.monthly_rent ? `₹${Number(property.monthly_rent).toLocaleString('en-IN')}/month` : 'Rent on request'
    : property.price_min
    ? Number(property.price_min) >= 10000000
      ? `₹${(Number(property.price_min) / 10000000).toFixed(2)} Cr`
      : `₹${Math.round(Number(property.price_min) / 100000)} Lakh`
    : 'Price on request'

  const bhkText = property.bhk?.length
    ? `${Array.isArray(property.bhk) ? property.bhk[0] : property.bhk} BHK `
    : ''

  const typeText = property.property_subtype || (property.property_pillar === 'residential' ? 'Residential Property' : property.property_pillar === 'institutional' ? 'Institutional Property' : property.property_pillar === 'land' ? 'Land / Plot' : property.property_category === 'flat' ? 'Flat'
    : property.property_category === 'plot' ? 'Plot'
    : property.property_category === 'rental' ? 'Rental'
    : 'Commercial Property')
  const cleanTypeText = bhkText ? typeText.replace(/^\d+\s*BHK\s*/i, '') : typeText

  const place = property.locality || property.sector || ''
  const title = `${bhkText}${cleanTypeText} in ${place} ${property.city || ''} — ${priceText}`.replace(/\s+/g, ' ').trim()

  const description = `${bhkText}${cleanTypeText} for ${property.listing_intent === 'rent' || property.property_category === 'rental' ? 'rent' : 'sale'} in ${place} ${property.city || ''}. ${priceText}. ${property.rera_number ? 'RERA: ' + property.rera_number + '.' : ''} ${property.description?.substring(0, 100) || ''} Contact on Orenzaa.`.replace(/\s+/g, ' ').trim()

  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}${propertyPath(property.id, property.title)}` },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${propertyPath(property.id, property.title)}`,
      images: property.photos?.[0]
        ? [{ url: property.photos[0], alt: property.title }]
        : ['/og-image.jpg'],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: property.photos?.[0] ? [property.photos[0]] : ['/og-image.jpg'],
    },
  }
}

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUUID(id)) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const [{ data: property, error: propertyError }, { data: offersData }, profileResult, savedResult] = await Promise.all([
    supabase.from('properties').select('*').eq('id', id).eq('is_active', true).single(),
    supabase.from('offers').select('id, title, description, valid_till').eq('property_id', id).order('created_at'),
    user ? supabase.from('profiles').select('phone').eq('id', user.id).single() : Promise.resolve({ data: null }),
    user ? supabase.from('saved_properties').select('id').eq('user_id', user.id).eq('property_id', id).maybeSingle() : Promise.resolve({ data: null }),
  ])
  const profile = profileResult.data
  const savedRow = savedResult.data

  if (propertyError || !property) notFound()
  const p = hideOwnerContact(property as Property)
  const buyer = buyerProfile(p)
  const offers = offersData || []
  const isSaved = !!savedRow

  const statusConfig: Record<string, { bg: string; color: string; border: string }> = {
    'Ready to Move':      { bg: 'rgba(34,197,94,0.08)',  color: '#22C55E', border: 'rgba(34,197,94,0.25)'  },
    'Under Construction': { bg: 'rgba(245,158,11,0.08)', color: '#F59E0B', border: 'rgba(245,158,11,0.25)' },
    'New Launch':         { bg: 'rgba(251,146,60,0.08)', color: '#FB923C', border: 'rgba(251,146,60,0.25)' },
  }

  const fmt = (n: number) => n >= 1e7 ? `₹${(n/1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${(n/1e5).toLocaleString('en-IN', { maximumFractionDigits: 2 })}L` : `₹${n}`
  const isRental = p.listing_intent === 'rent' || p.property_category === 'rental'
  const priceStr = isRental
    ? p.monthly_rent ? `${fmt(p.monthly_rent)} / month` : 'Rent on request'
    : p.price_min && p.price_max ? `${fmt(p.price_min)} – ${fmt(p.price_max)}`
      : p.price_min ? `From ${fmt(p.price_min)}` : 'Price on request'

  const sc = p.status ? statusConfig[p.status] : null
  const allTags = generatePropertyTags(p)
  const propertyDetails: [string, string][] = [
    ['Builder / Developer', p.builder || 'To be confirmed at site'],
    ['RERA ID', p.rera_number || 'Not provided'],
    ['Super / built-up area', p.super_area ? `${Number(p.super_area).toLocaleString('en-IN')} sq. ft.` : 'To be confirmed at site'],
    ['Carpet area', p.carpet_area ? `${Number(p.carpet_area).toLocaleString('en-IN')} sq. ft.` : 'To be confirmed at site'],
    p.floor_number != null ? ['Floor', `${p.floor_number}${p.total_floors ? ` of ${p.total_floors}` : ''}`] : null,
    p.floor_number == null && p.total_floors != null ? ['Total floors', `${p.total_floors}`] : null,
    p.furnished ? ['Furnishing', p.furnished] : null,
    p.age_years != null ? ['Property age', `${p.age_years} years`] : null,
    ['Possession timeline', p.possession_date || 'To be confirmed at site'],
    p.plot_area_sqyard ? ['Plot area', `${Number(p.plot_area_sqyard).toLocaleString('en-IN')} ${p.land_area_unit || 'sq. yard'}`] : null,
    p.facing ? ['Facing', p.facing] : null,
    p.parking ? ['Parking', 'Available'] : null,
    p.power_load ? ['Power load', p.power_load] : null,
    p.frontage_width != null ? ['Loading / frontage width', `${Number(p.frontage_width).toLocaleString('en-IN')} ft.`] : null,
    p.plot_type ? ['Plot classification', p.plot_type] : null,
    p.corner_plot ? ['Plot position', 'Corner plot'] : null,
    p.boundary_wall ? ['Boundary wall', 'Available'] : null,
    p.registry_done ? ['Registry', 'Completed'] : null,
    p.available_from ? ['Available from', p.available_from] : null,
    p.tenant_preference && p.tenant_preference !== 'Any' ? ['Tenant preference', p.tenant_preference] : null,
    p.gender_preference && p.gender_preference !== 'Any' ? ['Gender preference', p.gender_preference] : null,
    p.pets_allowed ? ['Pets', 'Allowed'] : null,
  ].filter((item): item is [string, string] => item !== null)

  return (
    <>
      <ViewTracker propertyId={p.id} userId={user?.id ?? null} />
      <Navbar /><div className="mx-auto max-w-7xl px-4 pt-3"><Compare id={p.id}/></div>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-28 md:pb-12">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-[#6B7280] mb-6">
          <a href="/properties" className="hover:text-[#111827] transition-colors">Properties</a>
          <span className="text-[#9CA3AF]">/</span>
          <span className="text-[#111827] truncate">{p.title}</span>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left */}
          <div className="lg:col-span-2">
            <PropertyDetailClient photos={p.photos || []} rera={p.rera_number} photoMetadata={p.photo_metadata || {}} />

            {/* Title & Meta */}
            <div className="mt-6 mb-5">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {sc && (
                  <span className="text-xs font-700 px-3 py-1 rounded-full"
                    style={{ background: sc.bg, color: sc.color, border: `1px solid ${sc.border}` }}>
                    {p.status}
                  </span>
                )}
                {p.is_featured && (
                  <span className="text-xs font-800 px-3 py-1 rounded-full bg-orange-50 text-[#FB923C] border border-orange-200">
                    ⭐ Featured
                  </span>
                )}
                {p.orenzaa_verified && p.media_review_status === 'approved' && (
                  <span className="text-xs px-3 py-1 rounded-full text-[#22C55E] bg-green-50 border border-green-100">
                    ✓ Orenzaa Verified · Media &amp; listing reviewed
                  </span>
                )}
                <ProjectReraBadge property={p} />
              </div>

              <div className="flex flex-col sm:flex-row items-start justify-between gap-4 mb-2">
                <h1 className="font-heading text-3xl font-800 text-[#111827]">{p.title}</h1>
                <div className="flex items-center gap-2 shrink-0 mt-1">
                  <HeartButton propertyId={p.id} userId={user?.id} initialSaved={isSaved} />
                  <WhatsAppButton
                    verifiedForPartner={property.is_active && property.orenzaa_verified===true}
                  propertyTitle={p.title}
                  price={priceStr}
                  location={[p.locality, p.sector, p.city].filter(Boolean).join(', ') || ''}
                  propertyId={p.id}
                  rera={p.rera_number}
                />
                </div>
              </div>
              <p className="text-[#6B7280] text-sm">
                {[p.builder, p.sector, p.city].filter(Boolean).join(' · ')}
              </p>
              <p className="mt-2 text-xs text-slate-500">RERA registration is a regulatory record. Orenzaa Verified means media and listing review; it is not a title or investment guarantee.</p>
            </div>

            {/* Price & Config */}
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 mb-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
                <div>
                  <div className="text-[#9CA3AF] text-xs mb-1 uppercase tracking-wider">{isRental ? 'Monthly rent' : 'Starting base price'}</div>
                  <div className="font-heading text-xl font-800 text-[#FB923C]">{priceStr}</div>
                </div>
                {p.property_subtype && (
                  <div>
                    <div className="text-[#9CA3AF] text-xs mb-1 uppercase tracking-wider">Property type</div>
                    <div className="font-semibold text-[#111827]">{p.bhk?.length ? p.property_subtype.replace(/^\d+\s*BHK\s*/i, '') : p.property_subtype}</div>
                  </div>
                )}
                {p.bhk && p.bhk.length > 0 && (
                  <div>
                    <div className="text-[#9CA3AF] text-xs mb-1 uppercase tracking-wider">Configuration</div>
                    <div className="font-heading text-xl font-800 text-[#111827]">{p.bhk.join(', ')} BHK</div>
                  </div>
                )}
                {p.city && (
                  <div>
                    <div className="text-[#9CA3AF] text-xs mb-1 uppercase tracking-wider">Location</div>
                  <div className="font-700 text-[#111827]">{[p.locality, p.sector, p.city].filter(Boolean).join(', ')}</div>
                  </div>
                )}
              </div>
            </div>

            {propertyDetails.length > 0 && (
              <section className="mb-5 rounded-2xl border border-[#E5E7EB] bg-white p-5">
                <h2 className="mb-4 font-heading text-lg font-700 text-[#111827]">Property details</h2>
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {propertyDetails.map(([label, value]) => (
                    <div key={label}><dt className="text-xs uppercase tracking-wide text-[#9CA3AF]">{label}</dt><dd className="mt-1 text-sm font-semibold text-[#111827]">{value}</dd></div>
                  ))}
                </dl>
              </section>
            )}

            {p.floor_plan && (
              <section className="mb-5 rounded-2xl border border-[#E5E7EB] bg-white p-5">
                <h2 className="mb-3 font-heading text-lg font-700 text-[#111827]">Floor plan</h2>
                <a href={p.floor_plan} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl bg-slate-50" aria-label="Open full-size floor plan">
                  <img src={p.floor_plan} alt={`Floor plan for ${p.title}`} className="mx-auto max-h-[560px] w-full object-contain" loading="lazy" />
                </a>
                <a href={p.floor_plan} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-orange-600">Open floor plan full size ↗</a>
              </section>
            )}

            {/* Description */}
            {buyer.tags.length > 0 && (
              <section className="my-6 rounded-2xl border border-amber-200 bg-amber-50 p-5" aria-labelledby="buyer-suitability">
                <h2 id="buyer-suitability" className="text-lg font-semibold text-slate-900">Ideal Buyer &amp; Business Suitability</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {buyer.tags.map(tag => <li key={tag} className="max-w-full break-words rounded-full border border-amber-200 bg-white px-3 py-1.5 text-sm text-amber-900"><span aria-hidden="true">✓ </span>{tag}</li>)}
                </ul>
                {buyer.explanation && <p className="mt-3 text-sm leading-relaxed text-slate-700">{buyer.explanation}</p>}
              </section>
            )}
            {p.description && (
              <div className="mb-5">
                <h2 className="font-heading text-lg font-700 mb-3 text-[#111827]">About this project</h2>
                <p className="text-[#6B7280] text-sm leading-relaxed whitespace-pre-line">{p.description}</p>
              </div>
            )}

            {/* Amenities */}
            {p.amenities && p.amenities.length > 0 && (
              <div className="mb-5">
                <h2 className="font-heading text-lg font-700 mb-3 text-[#111827]">Amenities</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {p.amenities.map(a => (
                    <div key={a} className="flex items-center gap-2.5 text-sm text-[#374151] bg-[#FAFAF9] border border-[#E5E7EB] rounded-xl px-3 py-2.5">
                      <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 bg-orange-50 text-[#FB923C]">
                        ✓
                      </span>
                      <span>{a}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* YouTube embed */}
            <ProjectVideo url={p.video_url} poster={p.photos?.[0]} />
            {p.youtube_url && (() => {
              const ytId = p.youtube_url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/)?.[1]
              return ytId ? (
                <div className="mb-5">
                  <h2 className="font-heading text-lg font-700 mb-3 text-[#111827]">Project Video</h2>
                  <div className="relative w-full rounded-2xl overflow-hidden" style={{ paddingBottom: '56.25%', background: '#F5F5F4' }}>
                    <iframe
                      src={`https://www.youtube.com/embed/${ytId}`}
                      title="Project Video"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="absolute inset-0 w-full h-full"
                    />
                  </div>
                </div>
              ) : null
            })()}

            {getInstagramEmbedUrl(p.instagram_url) && (
              <section className="mb-5">
                <h2 className="font-heading text-lg font-700 mb-3 text-[#111827]">Instagram Post / Reel</h2>
                <div className="mx-auto w-full max-w-[540px] overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
                  <iframe
                    src={getInstagramEmbedUrl(p.instagram_url)!}
                    title="Property Instagram post or reel"
                    loading="lazy"
                    allow="clipboard-write; encrypted-media; picture-in-picture; web-share"
                    allowFullScreen
                    className="block w-full border-0"
                    style={{ height: 650 }}
                  />
                </div>
              </section>
            )}

            {/* Offers */}
            <OffersDisplay offers={offers} />

            {/* Hashtags — clickable */}
            {allTags.length > 0 && (
              <div className="mb-5">
                <h2 className="font-heading text-sm font-700 mb-3 uppercase tracking-wider text-[#9CA3AF]">Tags</h2>
                <div className="flex flex-wrap gap-2">
                  {allTags.map(tag => (
                    <a key={tag} href={`/properties?tag=${encodeURIComponent(tag.replace('#', ''))}`}
                      className="text-xs font-600 px-3 py-1 rounded-full transition-all bg-orange-50 text-orange-600 border border-orange-100 hover:border-orange-300">
                      {tag}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <NearbyInfo nearby={p.nearby} />
            <PriceBreakdown property={p} />
            {p.listing_intent !== 'rent' && p.price_min != null && p.price_min > 0 && (
              <EMICalculator defaultAmount={p.price_min} />
            )}
          </div>

          {/* Right — sticky form */}
          <div className="lg:col-span-1">
            <div className="sticky top-20">
              <div role="note" className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm leading-relaxed text-amber-950">⚠️ <strong>Buyer Safety Advisory:</strong> Conduct independent legal title and registry verification before paying any advance token money. Orenzaa does not collect property payments; pay the dealer or builder directly.</div>
              {isRental&&<a className="mb-4 block underline" href="/agreement">Online E-Stamp Rent Agreement @ ₹799</a>}<VisitBookingModal userId={user?.id ?? null} propertyId={p.id} propertyTitle={p.title} />
              <p className="text-sm text-slate-600">Request a free callback. You can go back and edit your answers before confirming.</p>
              <div className="mt-4">
                <BannerAd position="property_detail_side" />
              </div>
            </div>
          </div>
        </div>
      <PropertyShelf view={p.id}/></main>
      <MobileNav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Properties', item: `${SITE_URL}/properties` },
          { '@type': 'ListItem', position: 3, name: p.title, item: `${SITE_URL}/property/${p.id}` },
        ],
      }) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'RealEstateListing',
            name: p.title,
            description: p.description,
            url: `${SITE_URL}/property/${p.id}`,
            image: p.photos?.length ? p.photos : undefined,
            mainEntity: {
              '@type': p.property_pillar === 'residential' || p.property_category === 'flat' ? 'Apartment' : 'Place',
              name: p.title,
              address: {
                '@type': 'PostalAddress',
                addressLocality: p.city,
                streetAddress: p.locality || undefined,
                addressCountry: 'IN',
              },
            },
            offers: (p.listing_intent === 'rent' || p.property_category === 'rental' ? p.monthly_rent : p.price_min) ? {
              '@type': 'Offer',
              price: p.listing_intent === 'rent' || p.property_category === 'rental' ? p.monthly_rent : p.price_min,
              priceCurrency: 'INR',
              url: `${SITE_URL}/property/${p.id}`,
              businessFunction: p.listing_intent === 'rent' || p.property_category === 'rental' ? 'http://purl.org/goodrelations/v1#LeaseOut' : 'http://purl.org/goodrelations/v1#Sell',
            } : undefined,
          }),
        }}
      />
    </>
  )
}
