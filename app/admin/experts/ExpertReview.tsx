'use client'
import {useState} from 'react'
import {useRouter} from 'next/navigation'
import toast from 'react-hot-toast'
import {createClient} from '@/lib/supabase/client'

type Expert={id:string;full_name:string|null;agency:string|null;email:string|null;phone:string|null;city:string|null;rera_number:string|null;verification_status:string;removed:boolean}

export default function ExpertReview({experts}:{experts:Expert[]}){
 const router=useRouter()
 const [busy,setBusy]=useState(false),[removed,showRemoved]=useState(false)
 const [query,search]=useState(''),[error,setError]=useState('')
 const rows=experts.filter(e=>e.removed===removed && [e.email,e.full_name,e.agency].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 async function review(expert:Expert,operation:'remove'|'restore'|'verified'|'rejected'){
  if(busy)return
  const label=expert.email||expert.full_name||expert.id
  if(operation==='remove'&&!window.confirm('Delete dealer access for '+label+'? Their sign-in, other roles and payment history will remain. You can restore access from Deleted.'))return
  if(operation==='restore'&&!window.confirm('Restore dealer access for '+label+'? Verification will require a new review.'))return
  setBusy(true)
  setError('')
  try{
   const result=await createClient().rpc('admin_experts',{target:expert.id,operation})
   if(result.error)throw result.error
   toast.success(operation==='remove'?'Dealer access deleted':operation==='restore'?'Dealer access restored':'Verification updated')
   window.dispatchEvent(new Event('orenzaa:experts-changed'))
   router.refresh()
  }catch(e){setError((e as Error).message||'Unable to update this account.')}
  finally{setBusy(false)}
 }
 return <div className="space-y-4">
  <h1 className="text-2xl font-bold">Property Dealers</h1>
  <div className="flex flex-wrap gap-2">
   <input type="search" aria-label="Find dealers" className="min-w-0 flex-1 rounded-xl border bg-white px-3 py-2" value={query} onChange={e=>search(e.target.value)} placeholder="Name, agency or email"/>
   {['Active','Deleted'].map((label,i)=><button key={label} aria-pressed={removed===!!i} onClick={()=>{showRemoved(!!i);setError('')}} className={'rounded-xl px-3 py-2 text-sm '+(removed===!!i?'bg-slate-900 text-white':'border bg-white')}>{label} ({experts.filter(e=>e.removed===!!i).length})</button>)}
  </div>
  {error&&<p role="alert" className="sticky top-16 rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}
  {rows.map(e=><article key={e.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm shadow-sm">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="min-w-0 break-words"><h2 className="text-base font-bold">{e.full_name||'Property Dealer'}</h2>
     <p className="mt-1 break-all"><span className="text-slate-500">Account email · </span>{e.email||'No email registered'}</p>
    </div>
    <button disabled={busy} onClick={()=>review(e,removed?'restore':'remove')} className={'rounded-lg border px-4 py-2 font-semibold disabled:opacity-50 '+(removed?'border-slate-300':'border-red-200 text-red-700 hover:bg-red-50')}>{removed?'Restore dealer':'Delete dealer'}</button>
   </div>
   <p>{[e.agency,e.city,e.phone].filter(Boolean).join(' · ')}</p>
   <p>RERA · {e.rera_number||'Not provided'} · Verification · {e.verification_status}</p>
   {!removed&&<div className="flex flex-wrap gap-3"><button disabled={busy} onClick={()=>review(e,'verified')} className="rounded-lg bg-green-700 px-4 py-2 text-white">Approve Verification</button><button disabled={busy} onClick={()=>review(e,'rejected')} className="rounded-lg border px-4 py-2">Reject Verification</button></div>}
  </article>)}
  {!rows.length&&<p>No matching dealers.</p>}
 </div>
}
