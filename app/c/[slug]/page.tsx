import {createClient} from '@/lib/supabase/server'
import {notFound} from 'next/navigation'
import {cache} from 'react'
import {partnerPrice} from '@/lib/partner-sharing'
import {propertyPath} from '@/lib/property-sharing'
import {isPartnerShareable} from '@/lib/partner-inventory'
import Link from 'next/link'
import {CaptureStore} from '@/components/Market'
const load=cache(async(slug:string)=>{
 const db=await createClient()
 const [{data:partner},{data}]=await Promise.all([db.rpc('marketplace',{op:'store',b:{slug}}),db.from('properties').select('*').eq('is_active',true).order('is_featured',{ascending:false})])
 if(!partner)notFound()
 return {partner,items:(data||[]).filter(isPartnerShareable)}
})
type Props={params:Promise<{slug:string}>}
export async function generateMetadata({params}:Props){
 const {partner,items}=await load((await params).slug)
 const image=items.find(p=>p.photos?.[0])?.photos[0]
 const title='Curated by '+partner.name+' — Orenzaa'+(partner.verified?' Verified':'')
 return {title,openGraph:{title,images:image?[new URL(image,'https://orenzaa.com').href]:[]}}
}
export default async function Store({params}:Props){
 const {partner,items}=await load((await params).slug)
 return <main className="mx-auto max-w-5xl p-4"><CaptureStore code={partner.code}/><Link href="/">Orenzaa</Link><h1 className="my-6 text-2xl font-bold">Curated by {partner.name} {partner.verified&&<span className="text-sm text-emerald-700">✓ Verified</span>}</h1><div className="grid grid-cols-2 gap-3">{items.map(p=><Link key={p.id} className="overflow-hidden rounded-xl border bg-white" href={propertyPath(p.id,p.title)+'?ref='+partner.code+'&callback=1'}>{p.photos?.[0]&&<img className="aspect-square w-full object-cover" src={p.photos[0]} alt={p.title}/>}<div className="space-y-2 p-3 text-sm"><strong>{partnerPrice(p)}</strong><h2>{p.title}</h2><p>{[p.locality,p.city].filter(Boolean).join(', ')}</p><span className="block rounded-lg bg-orange-600 p-2 text-center text-white">Get Price Sheet</span></div></Link>)}</div></main>
}
