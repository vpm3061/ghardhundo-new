'use client'
import { propertyPath } from '@/lib/property-sharing'
import {Compare} from './PropertyShelf'
import PhotoBadge from './PhotoBadge'
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import WhatsAppButton from './WhatsAppButton'
import HeartButton from './HeartButton'
import { createClient } from '@/lib/supabase/client'
import type { Property } from '@/lib/supabase/types'
import { propertySubtitle } from '@/lib/property-personas'
import BuyerBadge from './BuyerBadge'
import ProjectReraBadge from './ProjectReraBadge'

const AMENITY_ICONS: Record<string, string> = {
  'Swimming Pool': '🏊',
  'Gym':           '🏋️',
  '24hr Security': '🔒',
  'Parking':       '🅿️',
  'Club House':    '🏛️',
  'Power Backup':  '⚡',
  'Garden':        '🌿',
  'Kids Zone':     '🎠',
}

const STATUS_LABEL: Record<string, string> = {
  'Ready to Move':      'Ready to Move',
  'Under Construction': 'Under Construction',
  'New Launch':         'New Launch',
}

function getPriceDisplay(property: Property): string {
  if (property.listing_intent === 'rent' || property.property_category === 'rental') {
    return `₹${Number(property.monthly_rent || 0).toLocaleString('en-IN')}/mo`
  }
  if (property.price_min) {
    const price = Number(property.price_min)
    return price >= 10000000
      ? `₹${(price / 10000000).toFixed(2)} Cr`
      : `₹${(price / 100000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}L`
  }
  return 'Price on request'
}

function getSubtitle(property: Property): string {
  return propertySubtitle(property)
}

export default function PropertyCard({ property, userId, savedIds }: { property: Property; userId?: string; savedIds?: Set<string> }) {
  const cardRef = useRef<HTMLDivElement>(null)
  const impressionRecorded = useRef(false)
  useEffect(() => {
    const element = cardRef.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => {
      if (impressionRecorded.current || !entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) return
      impressionRecorded.current = true
      void createClient().from('property_impressions').insert({ property_id: property.id, user_id: userId ?? null })
      observer.disconnect()
    }, { threshold: 0.5 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [property.id, userId])
  const photo = property.photos?.[0]
  const price = getPriceDisplay(property)
  const subtitle = getSubtitle(property)
  const location = [property.locality || property.sector, property.city].filter(Boolean).join(', ')
  const statusText = property.status ? STATUS_LABEL[property.status] : null

  return (
    <div ref={cardRef}
      className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden group flex flex-col hover:shadow-lg hover:border-[#FB923C]/30 transition-all property-card"
      style={property.is_featured
        ? { border: '1.5px solid #FED7AA', boxShadow: '0 0 20px rgba(251,146,60,0.08)' }
        : {}}
    >
      {/* Photo */}
      <Link href={propertyPath(property.id, property.title)} className="block relative h-52 overflow-hidden bg-[#F5F5F4] shrink-0">
        {photo ? (
          <img
            src={photo}
            alt={property.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#D1D5DB" strokeWidth="1.5">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
              <polyline points="9,22 9,12 15,12 15,22"/>
            </svg>
          </div>
        )}

        {/* Scrim */}
        {photo && <PhotoBadge rera={property.rera_number} actual={property.photo_metadata?.[photo]?.is_actual_photo===true} />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />

        {/* Heart button */}
        <div className="absolute top-3 left-3">
          <HeartButton propertyId={property.id} userId={userId} initialSaved={savedIds?.has(property.id)} />
        </div>

        {/* Badges */}
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
          {property.is_featured && (
            <span className="text-[10px] font-800 tracking-wider px-2.5 py-1 rounded-full bg-[#FB923C] text-white">
              ⭐ FEATURED
            </span>
          )}
          {property.orenzaa_verified && property.rera_number && (
            <span className="text-[10px] font-700 px-2.5 py-1 rounded-full bg-white/90 text-[#22C55E] border border-green-100">
              {property.orenzaa_verified ? '✓ Orenzaa Verified & RERA Tagged' : 'RERA Number Listed'}
            </span>
          )}
        </div>
      </Link>

      {/* Content */}
      <div className="p-4 flex flex-col flex-1 gap-0">

        {/* Title */}
        <Link href={propertyPath(property.id, property.title)}>
          <h3 className="font-heading font-700 text-base leading-snug line-clamp-1 mb-1 text-[#111827] hover:text-[#FB923C] transition-colors">
            {property.title}
          </h3>
        </Link>

        {/* Price */}
        <p className="font-heading font-800 text-lg mb-0.5 leading-tight text-[#111827]">
          {price}
        </p>

        {/* Subtitle — BHK/area + location, per property type */}
        <p className="text-xs mb-2 flex items-center gap-1 truncate text-[#6B7280]">
          <span className="shrink-0">📍</span>
          <span className="truncate">{subtitle}</span>
        </p>

        <BuyerBadge property={property} />
        <div className="mt-2"><ProjectReraBadge property={property} /></div>

        {/* Status + amenities */}
        <div className="flex items-center justify-between mt-auto pt-3 mb-3">
          <span className="text-[11px] text-[#22C55E] font-medium">
            {statusText === 'Ready to Move' ? statusText : ''}
          </span>
          <span className="text-[11px] text-[#F59E0B] font-medium">
            {statusText && statusText !== 'Ready to Move' ? statusText : ''}
          </span>
          {property.amenities && property.amenities.length > 0 && (
            <div className="flex items-center gap-1">
              {property.amenities.slice(0, 4).map(a =>
                AMENITY_ICONS[a] ? (
                  <span key={a} title={a} className="text-sm leading-none select-none">
                    {AMENITY_ICONS[a]}
                  </span>
                ) : null
              )}
            </div>
          )}
        </div>

        <Compare id={property.id}/>
        <div className="flex gap-2">
          <Link
            href={propertyPath(property.id, property.title)+'?callback=1'}
            className="flex-1 text-center py-2 rounded-xl text-xs font-700 transition-all bg-[#FB923C] hover:bg-[#F59E0B] text-white"
          >
            Get Price Sheet &amp; Callback
          </Link>
          <WhatsAppButton
            verifiedForPartner={property.is_active && property.orenzaa_verified===true}
            propertyTitle={property.title}
            price={price}
            location={location || property.city || ''}
            propertyId={property.id}
            rera={property.rera_number}
            label="Share & Earn"
            className="flex-1 justify-center"
          />
        </div>
      </div>
    </div>
  )
}
