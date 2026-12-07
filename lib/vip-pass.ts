import type { VipPass } from './trust'
export const VIP_PASS_FIELDS = 'pass_id,buyer_name,buyer_phone_masked,property_name,builder_name,property_location,verification_code,visit_timestamp,purpose,urgency_timeline,micro_market,leads(status)' as const
type PassRow = { pass_id: string; buyer_name: string; buyer_phone_masked: string; property_name: string | null; builder_name: string | null; property_location: string | null; verification_code: string; visit_timestamp: string; purpose: string | null; urgency_timeline: string | null; micro_market: string | null; leads: { status: string } | { status: string }[] | null }
export function toVipPass(row: PassRow): VipPass {
  const lead = Array.isArray(row.leads) ? row.leads[0] : row.leads
  return { id: row.pass_id, name: row.buyer_name, maskedPhone: `+91 XXXXX-${row.buyer_phone_masked.slice(-4)}`, project: row.property_name || 'Property visit', builder: row.builder_name || 'To be confirmed at site', location: row.property_location || row.micro_market || 'To be confirmed at site', verificationCode: row.verification_code, visitDate: new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(row.visit_timestamp)), purpose: row.purpose || undefined, urgencyTimeline: row.urgency_timeline || undefined, status: lead?.status || 'New' }
}
