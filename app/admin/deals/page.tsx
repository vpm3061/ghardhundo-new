import { createClient } from '@/lib/supabase/server'
import DealReview from './DealReview'
export default async function DealsPage() {
 const supabase=await createClient()
 const {data,error}=await supabase.from('expert_deals').select('*,profiles!expert_deals_expert_id_fkey(full_name),leads(project_name)').order('created_at',{ascending:false})
 if(error)throw new Error('Unable to load deal records')
 return <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-8"><h1 className="text-2xl font-bold">Deal Settlements</h1><p className="text-sm text-slate-600">Review closed deals and enter the confirmed expert commission. These records do not initiate payment transfers. Mark Paid only after payment has been completed separately.</p>{data?.length?data.map(d=><DealReview key={d.id} deal={d}/>):<p>No closed deals awaiting review.</p>}</div>
}
