import { PURPOSES, TIMELINES, FUNDING, REQUIREMENT_BUDGETS, visitSlots } from './requirements'
export type VipPass = {
  id: string
  name: string
  project: string
  builder?: string
  location?: string
  verificationCode?: string
  status?: string
  microMarket?: string
  visitDate: string
  maskedPhone?: string
  costBreakdown?: { base: number | null; stampDuty: number | null; legalFees: number | null; onRoad: number | null }
  purpose?: string
  urgencyTimeline?: string
}

export function microMarketCode(value = 'As listed') {
  const slug = value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24)
  return slug || 'MARKET-UNSPECIFIED'
}

export function indiaToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function validateLead(input: unknown, now = new Date()) {
  if (!input || typeof input !== 'object') throw new Error('Invalid submission')
  const data = input as Record<string, unknown>
  const text = (key: string, max = 100) => {
    const value = data[key]
    if (value == null || value === '') return null
    if (typeof value !== 'string' || value.trim().length > max) throw new Error(`Invalid ${key}`)
    return value.trim()
  }
  const name = text('name')
  const phoneInput = text('phone', 25)?.replace(/[\s()-]/g, '') || ''
  const phone = /^[6-9]\d{9}$/.test(phoneInput) ? `+91${phoneInput}` : phoneInput
  if (!name || name.length < 2) throw new Error('Please enter your full name')
  if (!/^\+?[0-9]{10,15}$/.test(phone)) throw new Error('Please enter a valid phone number')
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  const requestId = text('request_id')
  const propertyId = text('property_id')
  const referrerId = text('referrer_id')
  if (!requestId || !uuid.test(requestId)) throw new Error('Invalid request ID')
  if (propertyId && !uuid.test(propertyId)) throw new Error('Invalid property')
  if (referrerId && !uuid.test(referrerId)) throw new Error('Invalid referral')
  if (data.disclaimer_accepted !== true) throw new Error('Please accept the contact consent and buyer safety notice')
  const purpose = text('purpose'), timeline = text('timeline'), funding = text('loan_status'), slot = text('urgency_timeline')
  if (!PURPOSES.includes(purpose as typeof PURPOSES[number])) throw new Error('Choose one of the three purposes')
  if (!TIMELINES.includes(timeline as typeof TIMELINES[number])) throw new Error('Choose a purchase timeline')
  if (!FUNDING.includes(funding as typeof FUNDING[number])) throw new Error('Choose a funding option')
  const chosen = visitSlots(now).find(s => s.label === slot)
  if (!chosen || text('visit_date') !== chosen.date) throw new Error('Your visit options have changed. Go back and choose a current visit slot.')
  const budget = text('budget')
  if (budget && !REQUIREMENT_BUDGETS.includes(budget as typeof REQUIREMENT_BUDGETS[number])) throw new Error('Choose a budget option')
  return {
    name, phone, request_id: requestId, property_id: propertyId, referrer_id: referrerId,
    visit_date: propertyId ? chosen.date : null, preferred_visit_date: chosen.date, whatsapp_consent: false,
    budget, bhk: null, timeline, loan_status: funding, purpose, urgency_timeline: slot, city: text('city'),
  }

}

export function passMessage(pass: VipPass) {
  const costs = pass.costBreakdown
  return `ORENZAA DIGITAL VIP SITE VISIT PASS\nClient: ${pass.name}\n${pass.maskedPhone ? `Buyer phone: ${pass.maskedPhone}\n` : ''}Project: ${pass.project}\nMicro-market code: ${microMarketCode(pass.microMarket)} (${pass.microMarket || 'As listed'})\nPass ID: ${pass.id}\nRequested visit date: ${pass.visitDate}\n${pass.urgencyTimeline ? `Preferred visit window: ${pass.urgencyTimeline.replaceAll('_', ' ')}\n` : ''}${pass.purpose ? `Purpose: ${pass.purpose}\n` : ''}${costs ? `Base price: ${costs.base == null ? 'Awaiting quote' : `INR ${costs.base.toLocaleString('en-IN')}`}\nStamp duty / registry: ${costs.stampDuty == null ? 'Awaiting quote' : `INR ${costs.stampDuty.toLocaleString('en-IN')}`}\nLegal fees: ${costs.legalFees == null ? 'Awaiting quote' : `INR ${costs.legalFees.toLocaleString('en-IN')}`}\nEstimated on-road total: ${costs.onRoad == null ? 'Pending full quote' : `INR ${costs.onRoad.toLocaleString('en-IN')}`}\n` : ''}Buyer Safety Advisory: Independently verify legal title and registry before paying any advance token money.\nOrenzaa is a technology-enabled property aggregator, not a developer, property owner, or title guarantor. It does not hold financial or legal liability for property disputes. Verify every transaction independently.\nOrenzaa does not collect property booking funds. Pay the dealer or builder directly.\nOur team will confirm the visit time.`
}

export function visitShareMessage(pass: VipPass) {
  return `Orenzaa VIP Visit Pass #${pass.id}\nProperty: ${pass.project}\nBuilder: ${pass.builder || 'To be confirmed'}\nLocation: ${pass.location || pass.microMarket || 'As listed'}\nRequested slot: ${pass.urgencyTimeline || 'To be confirmed'} · ${pass.visitDate} (IST)\nSubject to confirmation by Orenzaa.\nZero-Spam Promise: Direct coordination through Orenzaa Verified Expert`
}

export function priceBreakdown(values: {
  base_carpet_rate?: number | null; carpet_area?: number | null;
  government_charges_estimate?: number | null; gst_estimate?: number | null;
  maintenance_estimate?: number | null; other_charges_estimate?: number | null;
}) {
  const amount = (n: number | null | undefined) => n != null && Number.isFinite(Number(n)) && Number(n) >= 0 ? Number(n) : null
  const rate = amount(values.base_carpet_rate)
  const area = amount(values.carpet_area)
  const base = rate && area ? Math.round(rate * area * 100) / 100 : null
  const charges = [values.government_charges_estimate, values.gst_estimate, values.maintenance_estimate, values.other_charges_estimate].map(amount)
  return { base, total: base != null && charges.every(n => n != null) ? Math.round((base + charges.reduce<number>((sum, n) => sum + (n ?? 0), 0)) * 100) / 100 : null }
}
