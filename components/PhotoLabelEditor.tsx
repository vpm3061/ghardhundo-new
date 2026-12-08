'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import PhotoBadge, { type PhotoMetadata } from './PhotoBadge'
export default function PhotoLabelEditor({propertyId,photos}:{propertyId:string;photos:string[]}) {
  const [metadata,setMetadata]=useState<PhotoMetadata>({}),[busy,setBusy]=useState(''),[message,setMessage]=useState(''),[rera,setRera]=useState<string|null>(null)
  useEffect(()=>{void createClient().from('properties').select('photo_metadata,rera_number').eq('id',propertyId).single().then(({data,error})=>{if(error)setMessage('Could not load photo labels. Please refresh.');else{setMetadata(data?.photo_metadata || {});setRera(data?.rera_number||null)}})},[propertyId])
  async function update(url:string,actual:boolean) {
    setBusy(url);setMessage('')
    try {
      const {error}=await createClient().rpc('set_photo_authenticity',{property_id:propertyId,photo_url:url,is_actual_photo:actual})
      if(error)setMessage(error.message);else {setMetadata(m=>({...m,[url]:{is_actual_photo:actual}}));setMessage('Photo label saved.')}
    } catch {setMessage('Could not save photo label. Please retry.')} finally {setBusy('')}
  }
  return <details className="mt-3 rounded-xl border border-slate-200 bg-white p-3"><summary className="cursor-pointer text-sm font-semibold">Photo authenticity labels</summary><p className="mt-2 text-xs text-slate-500">Label actual site photographs accurately. Select Illustrative Render for concepts and 3D images. Changes save immediately.</p><div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">{photos.map((url,i)=><label key={url} className="block rounded-lg border p-2 text-xs"><div className="relative mb-2"><img src={url} alt={`Property photo ${i+1}`} className="h-40 w-full rounded object-contain"/><PhotoBadge rera={rera} actual={metadata[url]?.is_actual_photo===true}/></div><span>Photo {i+1}</span><select disabled={!!busy} value={metadata[url]?.is_actual_photo===true?'actual':'render'} onChange={e=>void update(url,e.target.value==='actual')} className="mt-1 block w-full rounded border p-2"><option value="render">Illustrative Render</option><option value="actual">Actual Site Photo</option></select></label>)}</div>{message&&<p role="status" className="mt-2 text-xs">{message}</p>}</details>
}
