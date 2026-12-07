import type { Property } from './supabase/types'

export const BUYER_PERSONAS = [
  { id: 'all', label: 'All', tags: [] },
  { id: 'family', label: 'Luxury Families & End-Users', tags: ['Luxury Families', 'End-Users'] },
  { id: 'rental', label: 'Rental Investors & NRIs', tags: ['Rental Investors', 'NRIs', 'Business Travelers', 'Airbnb / Passive Income'] },
  { id: 'professional', label: 'Doctors, CAs & Lawyers', tags: ['Doctors', 'CAs', 'Lawyers', 'Architects', 'Consultants'] },
  { id: 'corporate', label: 'Startups & IT', tags: ['Startups', 'IT Companies', 'MNCs', 'Corporate Teams'] },
  { id: 'retail', label: 'Retail Brands & Franchises', tags: ['Retail Brands', 'Franchise Owners', 'Salons', 'Clinics', 'Showrooms'] },
  { id: 'flagship', label: 'Cafes, Banks & HNI', tags: ['Rooftop Cafes', 'Restaurants', 'Banks', 'Flagship Showrooms', 'HNI Investors'] },
] as const

export function buyerProfile(p: Partial<Property>) {
  const residential = p.property_pillar === 'residential' || (!p.property_pillar && p.property_category === 'flat')
  const tags = (p.bestForTags?.length ? p.bestForTags : p.bestFor) || []
  return {
    tags: tags.length ? tags : residential ? ['Luxury Families', 'End-Users'] : [],
    badge: p.bestForBadge?.trim() || (residential ? 'Best For: Luxury Families & End-Users' : ''),
    explanation: p.bestForExplanation?.trim() || (residential ? 'Explore the layout, neighbourhood and everyday amenities for your family’s needs.' : ''),
  }
}

export function matchesBuyer(p: Partial<Property>, selected: string) {
  const option = BUYER_PERSONAS.find(x => x.id === selected)
  if (!option || option.id === 'all') return true
  const { tags, badge } = buyerProfile(p)
  const normalized = tags.map(t => t.toLowerCase().trim())
  return option.tags.some(tag => normalized.includes(tag.toLowerCase()) || badge.toLowerCase().includes(tag.toLowerCase()))
}

export function propertySubtitle(p: Partial<Property>) {
  const place = p.locality || p.sector || p.city
  const pillar = p.property_pillar || (p.property_category === 'plot' ? 'land' : p.property_category === 'commercial' ? 'commercial' : 'residential')
  const area = pillar === 'land' ? p.plot_area_sqyard : (p.super_area && p.super_area > 0 ? p.super_area : p.carpet_area)
  const areaText = area != null && Number.isFinite(Number(area)) && Number(area) > 0
    ? `${Number(area).toLocaleString('en-IN')} ${pillar === 'land' ? p.land_area_unit || 'sq. yard' : 'sq.ft.'}` : ''
  const bhk = Array.isArray(p.bhk) ? p.bhk[0] : p.bhk
  const detail = areaText || (pillar === 'residential' ? (bhk ? `${bhk} BHK` : p.property_subtype || 'Residential') : 'Area on request')
  return [detail, place].filter(Boolean).join(' · ')
}

export function matchesBudget(p: Partial<Property>, min: number, max: number) {
  const low = p.listing_intent === 'rent' ? p.monthly_rent : p.price_min
  const high = p.listing_intent === 'rent' ? low : p.price_max ?? low
  if (low == null && high == null) return false
  return (high ?? low ?? 0) >= min && (low ?? high ?? Infinity) <= max
}
