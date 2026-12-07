import { NextResponse } from 'next/server'
import { after } from 'next/server'
import { adminAction, publishJob, sameOrigin } from '@/lib/linkedin'

export const maxDuration = 120
export async function GET() {
  try { return NextResponse.json(await adminAction('status'), { headers: { 'Cache-Control': 'no-store' } }) }
  catch { return NextResponse.json({ error: 'Sign in as admin to view LinkedIn settings.' }, { status: 401 }) }
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  try {
    const body = await request.json()
    if (!['toggle', 'disconnect', 'share', 'drain'].includes(body.action)) return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    if (body.action === 'share' && !/^[0-9a-f-]{36}$/i.test(body.property_id || '')) return NextResponse.json({ error: 'Invalid property' }, { status: 400 })
    if (body.action === 'toggle' && typeof body.enabled !== 'boolean') return NextResponse.json({ error: 'Invalid setting' }, { status: 400 })
    const result = await adminAction(body.action, { enabled: body.enabled, property_id: body.property_id })
    if (body.action === 'share' && result?.id) after(() => publishJob(result.id).catch(() => {}))
    return NextResponse.json(result)
  } catch { return NextResponse.json({ error: 'Could not complete this action. Check your connection and that the listing is active, approved and has a photo.' }, { status: 400 }) }
}
