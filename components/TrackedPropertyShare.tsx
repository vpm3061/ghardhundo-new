'use client'
import {useState} from 'react'
import toast from 'react-hot-toast'
export default function TrackedPropertyShare({promo,catalogue=false}:{promo:string;catalogue?:boolean}) {
 const [fallback,setFallback]=useState(false)
 async function copy(){try{await navigator.clipboard.writeText(promo);setFallback(false);toast.success(catalogue?'Full catalogue copied.':'Promo text and link copied.')}catch{setFallback(true)}}
 return <div className="space-y-2"><div className="flex flex-wrap gap-2"><a target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text='+encodeURIComponent(promo)} className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm font-semibold text-green-800">{catalogue?'Share Full Catalogue on WhatsApp':'Share on WhatsApp'}</a><button onClick={()=>void copy()} className="rounded-xl border border-orange-200 px-3 py-2 text-sm font-semibold text-orange-800">{catalogue?'Copy Full Catalogue':'Copy Promo Text & Link'}</button></div>{fallback&&<label className="block text-xs text-slate-600">Clipboard is unavailable. Select and copy this message:<textarea readOnly value={promo} onFocus={e=>e.target.select()} className="mt-2 h-48 w-full rounded-lg border p-3"/></label>}</div>
}
