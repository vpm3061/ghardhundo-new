import { cookies } from 'next/headers'
import { isUUID } from '@/lib/is-uuid'
import { VIP_PASS_FIELDS, toVipPass } from '@/lib/vip-pass'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { validateLead } from '@/lib/trust'
import { calculateScore } from '@/lib/ai-scoring'


export async function POST(request: Request) {
  if (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 })
  }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Please sign in to submit your request' }, { status: 401 })
  let input: ReturnType<typeof validateLead>
  try {
    const raw = await request.text()
    if (raw.length > 8192) throw new Error('Submission is too large')
    input = validateLead(JSON.parse(raw))
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid submission' }, { status: 400 })
  }
  const fields = 'id, name, vip_pass_id, project_name, visit_date, property_id, purpose, timeline, loan_status, urgency_timeline, preferred_visit_date, budget'
  const { data: existing } = await supabase.from('leads').select(fields)
    .eq('user_id', user.id).eq('request_id', input.request_id).maybeSingle()
  const respond = async (lead: { id: string; name: string; vip_pass_id: string | null; project_name: string | null; visit_date: string | null; property_id: string | null; purpose: string | null; timeline: string | null; loan_status: string | null; urgency_timeline: string | null; preferred_visit_date: string | null; budget: string | null }) => {
    const { data: passRecord, error: passError } = lead.vip_pass_id
      ? await supabase.from('vip_passes').select(VIP_PASS_FIELDS).eq('pass_id', lead.vip_pass_id).single()
      : { data: null, error: null }
    if (passError) return NextResponse.json({ error: 'Your request is saved. Please retry to retrieve your pass.' }, { status: 503 })
    return NextResponse.json({
      leadId: lead.id,
      summary: { Purpose: lead.purpose, 'Purchase timeline': lead.timeline, Funding: lead.loan_status, 'Preferred visit': [lead.urgency_timeline, lead.preferred_visit_date, 'IST · subject to confirmation'].filter(Boolean).join(' · '), Budget: lead.budget || 'To be discussed', Property: lead.project_name || 'To be shortlisted' },
      pass: passRecord ? toVipPass(passRecord) : null,
    }, { headers: { 'Cache-Control': 'no-store' } })
  }
  if (existing) return respond(existing)
  const score = calculateScore({
    timeline: input.timeline || '', urgency_timeline: input.urgency_timeline || '',
    loan_status: input.loan_status || '', purpose: input.purpose || '',
  })
  const token = (await cookies()).get('orenzaa_attribution')?.value
  const { data, error } = await supabase.from('leads').insert({
    ...input, referrer_id: null, attribution_token: token && isUUID(token) ? token : null, user_id: user.id, source_tag: 'Orenzaa-001', status: 'New',
    disclaimer_accepted_at: new Date().toISOString(),
    ai_score: score.score, tier: score.tier,
  }).select(fields).single()
  if (error) {
    if (error.code === '23505') {
      const { data: duplicate } = await supabase.from('leads').select(fields)
        .eq('user_id', user.id).eq('request_id', input.request_id).maybeSingle()
      if (duplicate) return respond(duplicate)
    }
    const limited = error.message.includes('Too many requests')
    return NextResponse.json({ error: limited ? 'Too many requests. Please try again in an hour.' : 'Could not save your request. Please try again.' }, { status: limited ? 429 : 500 })
  }
  return respond(data)
}
