import { NextResponse } from 'next/server'
import { randomBytes } from 'node:crypto'
import { linkedinAdmin, LINKEDIN_CALLBACK, LINKEDIN_ORIGIN, sameOrigin } from '@/lib/linkedin'
import { seal } from '@/lib/linkedin-crypto'

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  try {
    const { user } = await linkedinAdmin()
    const id = process.env.LINKEDIN_CLIENT_ID?.trim()
    if (!id || !process.env.LINKEDIN_CLIENT_SECRET) return NextResponse.json({ error: 'LinkedIn app settings are missing.' }, { status: 503 })
    // Always initiate on the canonical host so the state cookie returns correctly.
    if (new URL(request.url).origin !== LINKEDIN_ORIGIN) return NextResponse.redirect(`${LINKEDIN_ORIGIN}/admin/social`, 303)
    const state = randomBytes(32).toString('hex')
    const target = new URL('https://www.linkedin.com/oauth/v2/authorization')
    target.search = new URLSearchParams({ response_type: 'code', client_id: id, redirect_uri: LINKEDIN_CALLBACK, state, scope: 'openid profile w_member_social' }).toString()
    const response = NextResponse.redirect(target, 303)
    response.cookies.set('linkedin_state', seal(JSON.stringify({ state, uid: user.id, expires: Date.now() + 600000 })), { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/linkedin', maxAge: 600 })
    return response
  } catch { return NextResponse.json({ error: 'Please sign in as the Orenzaa admin.' }, { status: 401 }) }
}
