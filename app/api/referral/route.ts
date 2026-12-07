import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isUUID } from '@/lib/is-uuid'

export async function GET() {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  const { data, error } = user ? await db.from('profiles').select('is_partner,partner_id').eq('id', user.id).maybeSingle() : { data: null, error: null }
  if (error) return NextResponse.json({ error: 'Share link unavailable' }, { status: 503 })
  return NextResponse.json({ partnerId: data?.is_partner ? data.partner_id : null }, { headers: { 'Cache-Control': 'private, no-store' } })
}
export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 })
  let body: { ref?: string; token?: string }
  try { const raw = await request.text(); if (raw.length > 1024) throw new Error(); body = JSON.parse(raw); if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error() } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }) }
  const jar = await cookies(), cookieToken = jar.get('orenzaa_attribution')?.value
  const token = cookieToken || body.token
  const db = await createClient()
  const { data, error } = await db.rpc('capture_partner_referral', { code: typeof body.ref === 'string' && /^ORZ-[A-Z0-9]+-\d+$/.test(body.ref) ? body.ref : null, previous_token: typeof token === 'string' && isUUID(token) ? token : null })
  if (error) return NextResponse.json({ error: 'Could not preserve referral' }, { status: 503 })
  const response = NextResponse.json({ attribution: data }, { headers: { 'Cache-Control': 'private, no-store' } })
  if (data) {
    const host = new URL(request.url).hostname
    const options = { path: '/', sameSite: 'lax' as const, secure: new URL(request.url).protocol === 'https:', expires: new Date(data.expiresAt), ...(host === 'orenzaa.com' || host === 'www.orenzaa.com' ? { domain: '.orenzaa.com' } : {}) }
    response.cookies.set('orenzaa_attribution', data.token, { ...options, httpOnly: true })
    response.cookies.set('orenzaa_ref', data.partnerId, { ...options, httpOnly: false })
  }
  return response
}
