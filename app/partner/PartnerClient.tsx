'use client'
import { Panel } from '@/components/Dashboard'
import Market from '@/components/Market'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import {
  PAYOUT_POLICY,
  partnerStage,
  confirmedPayout,
  type PartnerPortal,
} from '@/lib/partner'
import type { Property } from '@/lib/supabase/types'
import PartnerPoster from '@/components/PartnerPoster'
import PhotoBadge from '@/components/PhotoBadge'
import TrackedPropertyShare from '@/components/TrackedPropertyShare'
import {
  partnerPropertyPromo,
  partnerCataloguePromo,
} from '@/lib/partner-sharing'
import { propertyPath } from '@/lib/property-sharing'
import PartnerKycCard from './PartnerKycCard'
import PartnerProgress from '@/components/PartnerProgress'
type Prefill = {
  full_name: string | null
  phone: string | null
  whatsapp_number: string | null
  city: string | null
} | null
export default function PartnerClient({
  portal,
  profile,
  properties,
  kycSetup = false,
}: {
  portal: PartnerPortal
  profile: Prefill
  properties: Property[]
  kycSetup?: boolean
}) {
  const router = useRouter()
  const [day, rotate] = useState(0)
  useEffect(() => {
    const update = () => rotate(Math.floor((Date.now() + 19800000) / 86400000))
    update()
    const timer = setInterval(update, 60000)
    return () => clearInterval(timer)
  }, [])
  const eligible = properties.filter(
    (p) => p.photos?.[0] && p.rera_number && (p.monthly_rent || p.price_min),
  )
  const picks = eligible.length
    ? [
        ...eligible.slice(day % eligible.length),
        ...eligible.slice(0, day % eligible.length),
      ].slice(0, 3)
    : []
  const ranked = [...picks, ...properties.filter((p) => !picks.includes(p))]
  useEffect(() => {
    if (!portal.member) return
    const refresh = () => {
      if (document.visibilityState === 'visible') router.refresh()
    }
    const timer = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [portal.member, router])
  return !portal.member || !portal.partnerId ? (
    <Link href="/onboarding?role=partner">Join as a partner</Link>
  ) : (
    <Market mode="partner" code={portal.partnerId}>
      <Panel name="Profile">
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <p className="text-sm text-orange-800">Your Partner ID</p>
          <p className="mt-1 break-all text-2xl font-bold">
            {portal.partnerId}
          </p>
          <p className="mt-2 text-sm">
            {portal.member.full_name} · {portal.member.city} ·{' '}
            {portal.member.background}
          </p>
          <p className="mt-2 text-xs text-slate-600">
            Your tracked links preserve first-referral attribution for 90 days.
            Sharing does not confirm a visit or guarantee a payout.
          </p>
        </section>
      </Panel>
      <Panel name="Share">
        <section>
          <h2 id="share-properties" className="scroll-mt-24 text-xl font-bold">
            Today’s Sharing Kit
          </h2>
          <p className="mt-1 mb-4 text-sm text-slate-600">
            Start with today’s picks. Save a poster or status and copy your
            tracked caption. The Orenzaa Verified badge appears only on reviewed
            listings.
          </p>
          {properties.length > 0 && (
            <div className="mb-5 space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold">
                1-Tap Catalogue Share (Forward to Your Network)
              </h3>
              <p className="text-sm text-slate-600">
                Share all active published listings with your Partner ID in one
                message.
              </p>
              <div
                aria-label="Catalogue photo preview"
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {properties
                  .filter((p) => p.photos?.[0])
                  .slice(0, 4)
                  .map((p) => (
                    <a
                      key={p.id}
                      href={p.photos![0]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-0"
                    >
                      <img
                        src={p.photos![0]}
                        alt={p.title}
                        className="aspect-[4/3] w-full rounded-lg object-cover"
                      />
                      <span className="mt-1 block truncate text-xs text-slate-600">
                        {p.title}
                      </span>
                    </a>
                  ))}
              </div>
              <TrackedPropertyShare
                catalogue
                promo={partnerCataloguePromo(properties, {
                  name: portal.member.full_name,
                  id: portal.partnerId,
                })}
              />
            </div>
          )}
          {properties.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {ranked.map((p) => {
                const price =
                  p.listing_intent === 'rent'
                    ? p.monthly_rent
                      ? `₹${Number(p.monthly_rent).toLocaleString('en-IN')}/month`
                      : 'Rent on request'
                    : p.price_min
                      ? `₹${Number(p.price_min).toLocaleString('en-IN')}`
                      : 'Price on request'
                return (
                  <article
                    key={p.id}
                    className="overflow-hidden rounded-2xl border bg-white"
                  >
                    {picks.includes(p) && (
                      <p className="bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900">
                        Today’s pick · Photo, price and RERA available
                      </p>
                    )}
                    {p.photos?.[0] && (
                      <div className="relative aspect-[4/3] bg-slate-50">
                        <img
                          src={p.photos[0]}
                          alt={p.title}
                          className="h-full w-full object-contain"
                        />
                        <PhotoBadge
                          rera={p.rera_number}
                          actual={
                            p.photo_metadata?.[p.photos[0]]?.is_actual_photo ===
                            true
                          }
                        />
                      </div>
                    )}
                    <div className="space-y-3 p-4">
                      <Link
                        className="font-bold"
                        href={propertyPath(p.id, p.title)}
                      >
                        {p.title}
                      </Link>
                      <p className="text-sm">
                        {[p.locality || p.sector, p.city]
                          .filter(Boolean)
                          .join(', ')}{' '}
                        · {price}
                      </p>
                      <span className="inline-block rounded-full bg-green-50 px-2 py-1 text-xs text-green-800">
                        {p.orenzaa_verified
                          ? 'Orenzaa Verified'
                          : 'Published Listing'}
                      </span>
                      <p className="text-xs text-slate-500">
                        RERA ID: {p.rera_number || 'Not provided'}
                      </p>
                      <p className="rounded-lg bg-slate-50 p-3 text-xs">
                        Buyer tip ·{' '}
                        {p.listing_intent === 'rent'
                          ? 'Check the deposit, notice period and maintenance charges before signing.'
                          : 'Ask for the carpet area and a written breakdown of charges before booking.'}
                      </p>
                      <PartnerPoster
                        p={p}
                        name={portal.member!.full_name}
                        partner={portal.partnerId!}
                        price={price}
                      />
                      <TrackedPropertyShare
                        imageUrl={p.photos?.[0]}
                        promo={partnerPropertyPromo(p, {
                          name: portal.member!.full_name,
                          id: portal.partnerId!,
                        })}
                      />
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <p className="rounded-xl border bg-white p-5 text-sm text-slate-600">
              No published listings are available to share right now.
            </p>
          )}
        </section>
      </Panel>
      <Panel name="Wallet">
        <p className="rounded-xl bg-white p-4 text-sm">{PAYOUT_POLICY}</p>
        <PartnerKycCard kyc={portal.kyc} onboarding={kycSetup} />
      </Panel>
    </Market>
  )
}
