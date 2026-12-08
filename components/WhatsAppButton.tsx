'use client'
import { useState, useEffect } from 'react'
import { propertyShareMessage } from '@/lib/property-sharing'
import { createClient } from '@/lib/supabase/client'
import TrackedPropertyShare from './TrackedPropertyShare'
let partnerLookup: Promise<string | null> | null = null

interface WhatsAppButtonProps {
  propertyTitle: string
  price: string
  location: string
  propertyId: string
  rera?: string | null
  label?: string
  className?: string
  verifiedForPartner?: boolean
}

export default function WhatsAppButton({
  propertyId, propertyTitle, price, location, rera, label = 'Share on WhatsApp', className = '', verifiedForPartner=false,
}: WhatsAppButtonProps) {
  const [href, setHref] = useState('https://wa.me/')
  const [ready, setReady] = useState(false)
  const [partnerId,setPartnerId]=useState<string|null>(null)

  useEffect(() => {
    let active = true
    const update = (partnerId: string | null) => { if (active) setHref('https://wa.me/?text=' + encodeURIComponent(propertyShareMessage({ id: propertyId, title: propertyTitle, price, location, rera, partnerId }, window.location.origin))) }
    update(null)
    const load = () => {
      setReady(false)
      partnerLookup ||= fetch('/api/referral', { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('Share unavailable'); return r.json() }).then(d => d.partnerId || null)
      void partnerLookup.then(partnerId => { update(partnerId); if (active) {setPartnerId(partnerId);setReady(true)} }).catch(() => { partnerLookup = null })
    }
    load()
    const { data: { subscription } } = createClient().auth.onAuthStateChange(event => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') { partnerLookup = null; load() }
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [propertyId, propertyTitle, price, location, rera])

  if(ready&&partnerId) return verifiedForPartner
    ? <TrackedPropertyShare id={propertyId} title={propertyTitle} price={price} location={location} rera={rera} partnerId={partnerId}/>
    : <span className="text-xs text-slate-500">Partner sharing available after Orenzaa verification.</span>
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-disabled={!ready}
      title={ready ? label : 'Preparing your share link. Refresh if it stays unavailable.'}
      onClick={e => { e.stopPropagation(); if (!ready) e.preventDefault() }}
      suppressHydrationWarning
      className={`flex items-center gap-1.5 text-xs font-600 px-3 py-1.5 rounded-full transition-all ${className}`}
      style={{
        background: 'rgba(37,211,102,0.12)',
        border: '1px solid rgba(37,211,102,0.3)',
        color: '#25D366',
      }}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
        <path d="M12 0C5.373 0 0 5.373 0 12c0 2.124.558 4.121 1.53 5.857L0 24l6.335-1.502A11.95 11.95 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.886 0-3.66-.502-5.193-1.382l-.373-.22-3.76.892.944-3.66-.242-.386A9.98 9.98 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
      </svg>
      {label}
    </a>
  )
}
