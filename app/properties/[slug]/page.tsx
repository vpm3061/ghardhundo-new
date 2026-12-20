import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import PropertyDetailPage, { generateMetadata as propertyMetadata } from '@/app/property/[id]/page'
import { isUUID } from '@/lib/is-uuid'
function propertyId(slug: string) { const id = slug.slice(-36); if (!isUUID(id)) notFound(); return id }
export async function generateMetadata({ params,searchParams }: { searchParams:Promise<{ref?:string}>,params: Promise<{ slug: string }> }) {
  const meta=await propertyMetadata({ params: Promise.resolve({ id: propertyId((await params).slug) }) })
  const ref=(await searchParams).ref
  if(typeof ref!=='string'||!/^ORZ[0-9A-Z-]+$/i.test(ref))return meta
  const {data:p}=await (await createClient()).rpc('marketplace',{op:'store',b:{slug:ref.toLowerCase()}})
  if(!p)return meta
  const title='Curated by '+p.name+' — Orenzaa'+(p.verified?' Verified':'')
  return {...meta,openGraph:{...meta.openGraph,title}}
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return PropertyDetailPage({ params: Promise.resolve({ id: propertyId((await params).slug) }) })
}
