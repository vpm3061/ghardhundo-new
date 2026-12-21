import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { dossierPdf } from '@/lib/dossier'
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const official = new URL(request.url).searchParams.get('file') === 'official'
  const { data: p } = await (
    await createClient()
  ).rpc('marketplace', {
    op: 'download',
    b: {
      id,
      ticket: (await cookies()).get('orz_request')?.value,
      file: official ? 'official' : 'summary',
    },
  })
  if (!p || (official && typeof p !== 'string'))
    return new Response('Paid document unavailable.', { status: 403 })
  return new Response(
    official ? new Uint8Array(Buffer.from(p, 'base64')) : dossierPdf(p),
    {
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Type': 'application/pdf',
        'Content-Disposition':
          'attachment; filename=' +
          (official ? 'Official-price-sheet' : 'Orenzaa-priority-dossier') +
          '.pdf',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "sandbox; default-src 'none'",
      },
    },
  )
}
