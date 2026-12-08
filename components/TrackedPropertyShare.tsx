'use client'
import {useState} from 'react'
import {propertyPath,propertyShareMessage} from '@/lib/property-sharing'
export default function TrackedPropertyShare({id,title,location,price,rera,partnerId}:{id:string;title:string;location:string;price:string;rera?:string|null;partnerId:string}) {
 const [message,setMessage]=useState('')
 const url=new URL(propertyPath(id,title),'https://orenzaa.com');url.searchParams.set('ref',partnerId)
 async function copy(){try{await navigator.clipboard.writeText(url.href);setMessage('Tracked link copied.')}catch{setMessage(`Copy this link: ${url.href}`)}}
 return <div className="space-y-2"><div className="flex flex-wrap gap-2"><a target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text='+encodeURIComponent(propertyShareMessage({id,title,location,price,rera,partnerId},'https://orenzaa.com'))} className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm font-semibold text-green-800">Share on WhatsApp</a><button onClick={()=>void copy()} className="rounded-xl border border-orange-200 px-3 py-2 text-sm font-semibold text-orange-800">Copy Tracked Link</button></div>{message&&<p role="status" className="break-all text-xs text-slate-600">{message}</p>}</div>
}
