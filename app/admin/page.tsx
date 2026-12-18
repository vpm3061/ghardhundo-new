import Market from '@/components/Market'
import {createClient} from '@/lib/supabase/server'
import {money,type AdminCommand} from '@/lib/admin-command'
import Link from 'next/link'
export default async function AdminOverviewPage(){
 const {data,error}=await (await createClient()).rpc('get_admin_command')
 if(error)throw new Error('Unable to load the command center')
 const s=(data as AdminCommand).overview
 const stats=[['Today’s HOT Leads',String(s.hotToday),'/admin/leads'],['Active VIP Visits — Pending / Scheduled',String(s.activeVisits),'/admin/leads'],['Deals Closed — Total',String(s.closedDeals),'/admin/deals'],['Platform Share — Recorded / Pending',`${money(s.recorded)} / ${money(s.pending)}`,'/admin/deals'],['Platform Share — Actually Received in Bank',money(s.received),'/admin/deals'],['Partner Payouts — Pending / Paid',`${money(s.rewardPending)} / ${money(s.rewardPaid)}`,'/admin/deals']]
 return <div className="space-y-6">
<Market mode="admin"/><div><h1 className="text-2xl font-bold">Command Center</h1><p className="mt-2 text-sm text-slate-500">{new Date().toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'full'})} · India Standard Time</p></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{stats.map(([label,value,href])=><Link key={label} href={href} className="rounded-2xl border bg-white p-5"><h2 className="text-sm text-slate-600">{label}</h2><p className="mt-3 break-words text-2xl font-bold text-slate-900">{value}</p></Link>)}</div><p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">Recorded amounts are not bank receipts. Only manually confirmed bank receipts count as received. {s.unconfirmed} closed deal(s) still need a platform-share amount. Unconfirmed amounts are excluded from totals.</p></div>
}
