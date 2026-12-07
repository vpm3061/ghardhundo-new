import { createClient } from '@/lib/supabase/server'
import { isUUID } from '@/lib/is-uuid'
import { notFound } from 'next/navigation'
export const metadata = { title: 'VIP Pass Verification', robots: { index: false, follow: false }, referrer: 'no-referrer' as const }
export default async function VerifyPass({params}:{params:Promise<{code:string}>}) {
  const {code}=await params
  if (!isUUID(code)) notFound()
  const db=await createClient()
  const {data,error}=await db.rpc('verify_visit_pass',{code})
  if(error) return <main className="mx-auto max-w-lg p-8"><p role="alert">Verification is temporarily unavailable. Please try again.</p></main>
  if(!data) notFound()
  return <main className="mx-auto max-w-lg p-8"><h1 className="text-2xl font-bold">Orenzaa VIP Pass verified</h1><p className="mt-4">#{data.id}</p><p className="mt-2">{data.project}</p><p className="mt-2">{data.status}</p><p className="mt-5 text-sm text-slate-600">This confirms that Orenzaa issued the pass. It does not verify property title or confirm a visit appointment.</p></main>
}
