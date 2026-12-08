import {redirect} from 'next/navigation'
import {createClient} from '@/lib/supabase/server'
import Navbar from '@/components/Navbar'
import MobileNav from '@/components/MobileNav'
import PartnerClient from './PartnerClient'
import {isPartnerShareable} from '@/lib/partner-inventory'
import {hideOwnerContact} from '@/lib/property-privacy'
import type {Property} from '@/lib/supabase/types'
import type {PartnerPortal} from '@/lib/partner'
export const metadata={title:'Orenzaa Partner Portal',robots:{index:false,follow:false}}
export default async function PartnerPage({searchParams}:{searchParams:Promise<{setup?:string}>}){
 const {setup}=await searchParams
 const db=await createClient(),{data:{user}}=await db.auth.getUser()
 if(!user)redirect('/login?redirect=/partner')
 const [{data:portal,error},{data:profile},{data:properties,error:propertyError}]=await Promise.all([
  db.rpc('get_partner_portal'),db.from('profiles').select('full_name,phone,whatsapp_number,city').eq('id',user.id).single(),
  db.from('properties').select('*').eq('is_active',true).order('is_featured',{ascending:false}).order('created_at',{ascending:false})
 ])
 if(error||propertyError)throw new Error('Unable to load partner portal. Please retry.')
 return <><Navbar/><main className="mx-auto max-w-6xl px-4 py-8 pb-28"><h1 className="text-3xl font-bold text-slate-900">Orenzaa Partner Portal</h1><p className="mt-2 mb-6 text-slate-600">Share published properties. Track your referrals and confirmed rewards in one place.</p><PartnerClient portal={portal as PartnerPortal} profile={profile} properties={(properties||[]).filter(isPartnerShareable).map(p=>hideOwnerContact(p as Property))} kycSetup={setup==='kyc'}/></main><MobileNav/></>
}
