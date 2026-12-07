import { after, NextResponse } from 'next/server'
import { equalSecret, jobSignature } from '@/lib/linkedin-crypto'
import { publishJob } from '@/lib/linkedin'

export const maxDuration = 120
export async function POST(request: Request) {
  try {
    const { id } = await request.json()
    if (!/^[0-9a-f-]{36}$/i.test(id || '')) return new NextResponse(null, { status: 400 })
    if (!equalSecret(request.headers.get('x-orenzaa-signature') || '', jobSignature(id))) return new NextResponse(null, { status: 401 })
    after(() => publishJob(id).catch(() => {}))
    return NextResponse.json({ accepted: true }, { status: 202 })
  } catch { return new NextResponse(null, { status: 503 }) }
}
