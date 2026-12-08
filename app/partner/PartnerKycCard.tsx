'use client'
import {useState} from 'react'
import {useRouter} from 'next/navigation'
import {createClient} from '@/lib/supabase/client'
import type {PartnerKyc} from '@/lib/partner'

const EMPTY={pan:'',aadhaar:'',account_holder:'',account_number:'',ifsc:'',upi:''}
const input='mt-1 block w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900'
export default function PartnerKycCard({kyc,onboarding=false}:{kyc:PartnerKyc|null;onboarding?:boolean}) {
 const router=useRouter()
 const [editing,setEditing]=useState(onboarding||!kyc),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[form,setForm]=useState(EMPTY)
 function change(key:keyof typeof EMPTY,value:string){setForm(f=>({...f,[key]:value}));setError('')}
 function skip(){setForm(EMPTY);window.location.assign('/partner')}
 async function submit(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError('');setMessage('')
  try {
   const {error}=await createClient().rpc('save_partner_kyc',Object.fromEntries(Object.entries(form).map(([k,v])=>[k,v.trim()||null])))
   if(error)throw error
   setForm(EMPTY)
   if(onboarding){window.location.assign('/partner');return}
   setEditing(false);setMessage('Your details have been submitted for review.');router.refresh()
  } catch(e){setError((e as {message?:string}).message||'Could not save your details. Please try again.')}
  finally{setBusy(false)}
 }
 return <section className="rounded-2xl border bg-white p-5 sm:p-6" aria-labelledby="partner-kyc-title">
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="partner-kyc-title" className="text-xl font-bold">Payout &amp; KYC Details</h2><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{!kyc?'Not Submitted':kyc.status==='verified'?'Verified':'Submitted for Review'}</span></div>
  <p className="mt-2 text-sm text-slate-600">{onboarding?'You can add these details now or skip and start sharing. ':''}KYC is not needed to share listings. Reward transfers happen only after KYC is verified and the payout conditions are met.</p>
  {kyc&&<div className="mt-3 space-y-1 text-sm"><p>PAN: {kyc.panMasked}</p>{kyc.aadhaarMasked&&<p>Aadhaar: {kyc.aadhaarMasked}</p>}{kyc.bankMasked&&<p>Bank account: {kyc.bankMasked}</p>}{kyc.upiMasked&&<p>UPI: {kyc.upiMasked}</p>}</div>}
  {!editing?<button className="mt-3 text-sm text-orange-800 underline" onClick={()=>{setForm(EMPTY);setEditing(true)}}>Update payout details</button>:<form onSubmit={submit} autoComplete="off" className="mt-5 space-y-4">
   <p className="text-xs text-slate-500">{kyc?'Leave a field blank to keep its saved value. Changes require a fresh review.':'To submit KYC, add your PAN and complete bank details or a UPI ID. Aadhaar is optional.'}</p>
   <div className="grid gap-4 sm:grid-cols-2">
    <label className="block text-sm">PAN Number<input required={!kyc} pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" maxLength={10} placeholder={kyc?.panMasked||'ABCDE1234F'} className={input} value={form.pan} onChange={e=>change('pan',e.target.value.toUpperCase())}/></label>
    <label className="block text-sm">Aadhaar Number (optional)<input inputMode="numeric" pattern="[2-9][0-9]{11}" maxLength={12} placeholder={kyc?.aadhaarMasked||'12-digit Aadhaar number'} className={input} value={form.aadhaar} onChange={e=>change('aadhaar',e.target.value.replace(/\s/g,''))}/></label>
    {([['account_holder','Account Holder Name'],['account_number','Account Number'],['ifsc','IFSC'],['upi','UPI ID']] as const).map(([key,label])=><label key={key} className="block text-sm">{label}<input className={input} maxLength={key==='account_number'?18:key==='ifsc'?11:100} inputMode={key==='account_number'?'numeric':'text'} value={form[key]} onChange={e=>change(key,key==='ifsc'?e.target.value.toUpperCase():e.target.value)}/></label>)}
   </div>
   <p className="text-xs text-slate-500">Saved identity and account numbers are masked. You can update these details here before payout.</p>
   <div className="flex flex-wrap gap-3"><button disabled={busy} className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?'Submitting…':onboarding?'Save & Continue':'Submit for Review'}</button>{onboarding?<button type="button" disabled={busy} onClick={skip} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold disabled:opacity-50">Skip for Now</button>:kyc&&<button type="button" disabled={busy} className="px-3 text-sm underline" onClick={()=>{setForm(EMPTY);setEditing(false)}}>Cancel</button>}</div>
  </form>}
  {error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}{message&&<p role="status" className="mt-3 text-sm text-green-800">{message}</p>}
 </section>
}
