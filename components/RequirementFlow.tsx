'use client'
import {useState} from 'react'
import {captureAttribution} from '@/lib/referral-client'
export default function RequirementFlow({propertyId,propertyTitle}:{userId:string|null;propertyId?:string;propertyTitle?:string;onSuccess?:()=>void}){
 const [answers,set]=useState<string[]>([]),[busy,wait]=useState(false),[error,fail]=useState('')
 const choices=[['Within 15 Days','15-30 Days','Exploring'],['Ready Capital','Pre-Approved Loan','Need Loan']]
 const field='block w-full rounded-xl border p-3'
 async function submit(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault();wait(true);fail('')
 const data=Object.fromEntries(new FormData(e.currentTarget))
 try{await captureAttribution()
 const response=await fetch('/api/market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,id:propertyId,action:'enquire',timeline:answers[0],funding:answers[1],consent:true})})
 const result=await response.json();if(!result.ok)throw Error(result.error)
 location.assign('/thank-you'+(propertyId?'?id='+encodeURIComponent(propertyId):''))
 }catch(e){fail((e as Error).message);wait(false)}
 }
 return <section className="space-y-4 text-slate-900"><p className="text-sm">{propertyTitle}</p><p>Step {answers.length+1} of 3</p><progress className="w-full accent-orange-500" max={3} value={answers.length+1}/><h3 className="font-bold">{['When are you looking to move forward?','How will you fund your purchase?','Where can we reach you?'][answers.length]}</h3>
 {choices[answers.length]?.map(c=><button key={c} className={field+' hover:bg-orange-50'} onClick={()=>set([...answers,c])}>{c}</button>)}
 {answers.length===2&&<form className="space-y-3" onSubmit={submit}>{!propertyId&&<><select className={field} name="category" aria-label="Requirement type"><option>Sale</option><option>Rent</option><option>Luxury</option></select><input required className={field} name="city" placeholder="Preferred city"/><input required className={field} name="budget" placeholder="Budget"/></>}<input required minLength={2} maxLength={80} name="name" autoComplete="name" className={field} placeholder="Full name"/><input required type="tel" pattern="[6-9][0-9]{9}" name="phone" className={field} placeholder="10-digit WhatsApp number"/><label className="block text-sm"><input required type="checkbox"/> I agree to calls and WhatsApp messages about this request from Orenzaa and up to three property experts who may pay to access my contact details.</label><button disabled={busy} className={field+' bg-orange-600 text-white'}>{busy?'Submitting…':'Request Callback'}</button></form>}
 {answers.length>0&&<button disabled={busy} onClick={()=>set(answers.slice(0,-1))}>Back</button>}<p role="alert">{error}</p><p className="rounded-xl bg-orange-50 p-3 text-sm">Protected Like Family: Just like an elder guides a child, Orenzaa walks beside you at every step with zero pressure.</p></section>
}
