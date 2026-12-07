import { NextRequest, NextResponse } from 'next/server'
import { adminAction, linkedinAdmin, LINKEDIN_CALLBACK, LINKEDIN_ORIGIN } from '@/lib/linkedin'
import { equalSecret, seal, unseal, workerKey } from '@/lib/linkedin-crypto'

export async function GET(request: NextRequest) {
  let status = 'connection_failed'
  try {
    const { user } = await linkedinAdmin()
    const stored = JSON.parse(unseal(request.cookies.get('linkedin_state')?.value || ''))
    if (stored.uid !== user.id || stored.expires < Date.now() || !equalSecret(stored.state, request.nextUrl.searchParams.get('state') || '')) throw new Error('Invalid state')
    const code = request.nextUrl.searchParams.get('code')
    if (!code || request.nextUrl.searchParams.has('error')) throw new Error('Authorization denied')
    const response = await fetch('https://www.linkedin.com/oauth/v2/accessToken', { method: 'POST', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: LINKEDIN_CALLBACK, client_id: process.env.LINKEDIN_CLIENT_ID!.trim(), client_secret: process.env.LINKEDIN_CLIENT_SECRET!.trim() }) })
    if (!response.ok) throw new Error('Token exchange failed')
    const token = await response.json()
    if (!token.access_token || !Number.isFinite(Number(token.expires_in)) || Number(token.expires_in) <= 0) throw new Error('Invalid token')
    if (token.scope && !String(token.scope).split(/[ ,]+/).includes('w_member_social')) throw new Error('Posting permission missing')
    const profileResponse = await fetch('https://api.linkedin.com/v2/userinfo', { headers: { Authorization: `Bearer ${token.access_token}` }, signal: AbortSignal.timeout(15000) })
    if (!profileResponse.ok) throw new Error('Profile access failed')
    const profile = await profileResponse.json()
    if (!/^[A-Za-z0-9_-]+$/.test(profile.sub)) throw new Error('Invalid member')
    await adminAction('save', { author: `urn:li:person:${profile.sub}`, name: profile.name || 'LinkedIn member', token: seal(token.access_token), worker_key: workerKey(), expires_at: new Date(Date.now() + Number(token.expires_in) * 1000).toISOString() })
    status = 'connected'
  } catch { /* Never log tokens, authorization codes or provider response bodies. */ }
  const response = NextResponse.redirect(`${LINKEDIN_ORIGIN}/admin/social?status=${status}`)
  response.cookies.set('linkedin_state', '', { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/linkedin', maxAge: 0 })
  return response
}
