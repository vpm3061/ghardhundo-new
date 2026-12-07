import { VIP_PASS_FIELDS, toVipPass } from '@/lib/vip-pass'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateVipPassPdf } from '@/lib/pdf/vipPassGenerator'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
  const { data: pass, error } = await supabase.from('vip_passes')
    .select(VIP_PASS_FIELDS)
    .eq('pass_id', id).single()
  if (error || !pass) return NextResponse.json({ error: 'Pass not found' }, { status: 404 })
  const pdf = generateVipPassPdf(toVipPass(pass))
  const body = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer
  return new Response(body, { headers: {
    'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${pass.pass_id}.pdf"`,
    'Cache-Control': 'private, no-store',
  } })
}
