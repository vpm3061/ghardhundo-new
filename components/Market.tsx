'use client'
import {useCallback,useEffect,useState,useRef} from 'react'
import {createClient} from '@/lib/supabase/client'
import {captureAttribution} from '@/lib/referral-client'
import PhotoUpload from './PhotoUpload'
import Link from 'next/link'

const button='inline-block rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50'
const panel='space-y-3 rounded-2xl border border-slate-200 bg-white p-4'
const money=(n:number)=>'₹'+Number(n).toLocaleString('en-IN')
type Fields=Record<string,string|number|boolean>
export function CaptureStore({code}:{code:string}){
 useEffect(()=>{const url=new URL(location.href);url.searchParams.set('ref',code);history.replaceState(null,'',url);void captureAttribution().catch(()=>{})},[code])
 return null
}
export function Checkout({product,id,label,amount,onPaid}:{product:string,id?:string,label:string,amount?:number,onPaid?:()=>void}){
 const [note,set]=useState(''),[busy,lock]=useState(false),[paid,finish]=useState(false)
 const key='checkout:'+product+':'+(id||'')
 async function post(body:Fields){
 const res=await fetch('/api/market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(res.status===401){location.assign('/login?redirect='+encodeURIComponent(location.pathname));throw Error('Sign in to continue')}
 const data=await res.json()
 if(!res.ok)throw Error(data.error)
 return data
 }
 async function verify(result:Fields){
 try{sessionStorage.setItem(key,JSON.stringify(result));await post(result);sessionStorage.removeItem(key);finish(product!=='recharge');set('Payment confirmed.');onPaid?.()}
 catch{set('Payment pending verification. Click again to verify without paying again. Reference '+result.razorpay_payment_id)}
 finally{lock(false)}
 }
 async function start(){
 lock(true);set('')
 try{
 const pending=sessionStorage.getItem(key)
 if(pending)return await verify(JSON.parse(pending))
 if(!('Razorpay' in window))await new Promise<void>((resolve,reject)=>{const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.onload=()=>resolve();script.onerror=()=>reject(Error('Checkout unavailable'));document.head.append(script)})
 const order=await post({action:'order',product,id:id||'',amount:amount||0})
 const Gateway=(window as unknown as {Razorpay:new(o:object)=>{open:()=>void}}).Razorpay
 new Gateway({...order,name:'Orenzaa',handler:verify,modal:{ondismiss:()=>lock(false)}}).open()
 }catch(e){set((e as Error).message);lock(false)}
 }
 return <div><button type="button" className={button} disabled={busy||paid} onClick={start}>{busy?'Processing…':label}</button><p role="status">{note}</p></div>
}

type Item={id:string,uid:string,kind:string,state:string,amount:number,created:string,body:Record<string,string>}
type Listing={id:string,title:string,listing_type:string,is_active:boolean,media_review_status:string,city:string}
type Snapshot={balance:number,reward:number,rows:Item[],rates:Record<string,number>,users:{id:string,name:string,blocked:boolean,role:string,partner:string,kyc:string}[],leads:{id:string,title:string,city:string,state:string,tier:string,category:string,budget:string,phone:string,unlocks:number,partner:string}[]}
function Tip({row}:{row:Item}){
 const video=row.body.video?.match(/^https:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/)?.[1]
 return <article className={panel}><p>{row.body.title}</p>{video&&<iframe title={row.body.title} loading="lazy" className="aspect-video w-full" src={'https://www.youtube-nocookie.com/embed/'+video} allowFullScreen/>}</article>
}
export default function Market({mode,code}:{mode:'owner'|'expert'|'customer'|'partner'|'admin',code?:string}){
 const [data,save]=useState<Snapshot>(),[items,list]=useState<Listing[]>([]),[note,set]=useState(''),[amount,change]=useState(500),[photos,upload]=useState<string[]>([]),[boost,offer]=useState(''),[busy,lock]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 const admin=mode==='admin',expert=mode==='expert',partner=mode==='partner',owner=mode==='owner'
 const refresh=useCallback(async()=>{
 const db=createClient()
 const res=await db.rpc('marketplace',{op:'view'})
 if(res.error){save(undefined);set(res.error.message);return}
 save(res.data)
 if(admin||expert||owner){
 let q=db.from('properties').select('id,title,listing_type,is_active,media_review_status,city').order('created_at',{ascending:false})
 if(owner)q=q.eq('created_by',(await db.auth.getUser()).data.user?.id)
 if(expert)q=q.eq('is_active',true).eq('media_review_status','approved').in('listing_type',['owner','builder'])
 const result=await q
 if(result.error)set(result.error.message)
 list(result.data||[])
 }
 },[admin,expert,owner])
 useEffect(()=>{void refresh();const timer=setInterval(()=>{if(!document.hidden)void refresh()},30000);return()=>clearInterval(timer)},[refresh])
 async function run(op:string,b:object){
 if(busy)return
 lock(true)
 try{
 const res=await createClient().rpc('marketplace',{op,b})
 set(res.error?.message||'Saved successfully.')
 if(!res.error&&op==='submit'){offer(res.data);upload([]);dialog.current?.showModal()}
 await refresh()
 }finally{lock(false)}
 }
 function action(label:string,b:Fields,op='admin'){return <button disabled={busy} className={button} onClick={()=>run(op,b)}>{label}</button>}
 function form(label:string,fields:React.ReactNode,extra:Fields,op='admin'){
 return <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void run(op,{...extra,...Object.fromEntries(new FormData(e.currentTarget)),...(op==='submit'?{photos}:{})})}}>{fields}<button className={button} disabled={busy}>{label}</button></form>
 }
 const cash=<input required name="amount" placeholder="Amount in ₹" aria-label="Amount in rupees" type="number" min="1"/>
 if(!data)return <p role="status">{note||'Loading…'}</p>
 const url='https://orenzaa.com/c/'+code?.toLowerCase()+'?ref='+code
 const orders=data.rows.filter(r=>['credit','payment','withdraw','unlock'].includes(r.kind)&&(mode!=='customer'||r.body.product==='agreement'))
 const steps=['pending','approved','scheduled','visited','closed']
 return <section className="my-5 space-y-4 text-sm text-slate-800 [&_input]:min-w-0 [&_input]:rounded-xl [&_input]:border [&_input]:p-3 [&_select]:max-w-full [&_select]:rounded-xl [&_select]:border [&_select]:p-3 [&_summary]:cursor-pointer [&_summary]:font-bold">
 {note&&<button onClick={()=>set('')} role="status" className="sticky top-20 z-20 rounded-xl bg-amber-100 p-3">{note} ×</button>}
 {owner&&<div className={panel}><h2 className="text-xl font-bold">List a property for free</h2>
 <p>Upload two to four photos. Minimum monthly rent ₹25,000.</p><PhotoUpload photos={photos} setPhotos={upload} maxFiles={4}/>
 {form('Submit for approval',<><select name="role" aria-label="Listing as"><option value="owner">Property Owner</option><option value="builder">Builder</option></select><select name="intent" aria-label="Transaction"><option value="sale">Sale</option><option value="rent">Rent</option></select><select name="category" aria-label="Property type"><option value="flat">Residential</option><option value="commercial">Commercial</option></select>{['Title','City','Locality','RERA'].map(k=><input key={k} name={k} required={k!=='RERA'} placeholder={k} aria-label={k}/>)}<input type="number" required min="25000" name="price" placeholder="Sale price or monthly rent ₹"/></>,{},'submit')}
 <dialog className="m-auto max-w-sm space-y-4 rounded-2xl p-6 backdrop:bg-black/50" ref={dialog}><h2 className="text-xl font-bold">Submitted for review</h2><p>Optional urgent placement for seven days. Your boost starts once your listing is approved.</p>{boost&&<Checkout product="boost" id={boost} label="7-Day URGENT Boost @ ₹299"/>}<button onClick={()=>dialog.current?.close()}>Skip for now</button></dialog></div>}
 {partner&&<><div className={panel}><h2 className="text-lg font-bold">My storefront</h2><Link href={url} className="block break-all underline">{url}</Link><div className="flex flex-wrap gap-2"><a className={button} href={'https://wa.me/?text='+encodeURIComponent(url)}>Share catalogue</a><button className={button} onClick={()=>navigator.share?navigator.share({url}).catch(()=>{}):navigator.clipboard.writeText(url).then(()=>set('Copied'))}>Share or copy link</button><Link className={button} href="/owner">Submit Owner Property</Link></div></div><details className={panel}><summary>Learning &amp; Tips</summary>{data.rows.filter(r=>r.kind==='tip').map(r=><Tip key={r.id} row={r}/>)}</details></>}
 {(expert||partner)&&<div className={panel}><h2 className="text-lg font-bold">Wallet · {money(partner?data.reward:data.balance)}</h2>{partner?form('Request withdrawal',<input type="number" required name="amount" min="500" placeholder="₹500 minimum"/>,{},'withdraw'):<><input type="number" min="1" value={amount} aria-label="Recharge amount" onChange={e=>change(+e.target.value)}/><Checkout label={'Top up '+money(amount)} product="recharge" amount={amount} onPaid={refresh}/></>}</div>}

 {admin&&<><details className={panel}><summary>Users &amp; KYC · {data.users?.length}</summary>{data.users?.map(u=><article key={u.id} className={panel}><strong>{u.name} · {u.role} {u.partner}</strong><p>{u.kyc}</p><div className="flex flex-wrap gap-2">{action(u.blocked?'Unblock':'Block account',{action:'block',id:u.id,blocked:!u.blocked})}{u.kyc!=='verified'&&action('Verify profile',{action:'verify',id:u.id})}</div>{u.partner&&form('Credit confirmed reward',cash,{action:'credit',id:u.id})}</article>)}</details>
 <details className={panel}><summary>Lead prices &amp; partner updates</summary>{form('Set price',<><select name="category">{['Rent','Sale','Luxury'].map(v=><option key={v}>{v}</option>)}</select><select name="tier"><option>HOT</option><option>WARM</option><option>COLD</option></select>{cash}</>,{action:'rate'})}
 <p>{Object.entries(data.rates||{}).map(([k,v])=>k+' '+money(v)).join(' · ')}</p>
 {form('Publish tip',<><input required name="title" placeholder="Learning tip"/><input type="url" name="video" placeholder="Optional YouTube URL"/></>,{action:'tip'})}
 {form('Notify All Partners',<input required name="title" placeholder="Portal announcement"/>,{action:'notify'})}</details></>}
 {(admin||owner||expert)&&<details open={owner} className={panel}><summary>{admin?'Property approvals':expert?'Owner & Builder listings · My Catalog':'My submissions'}</summary>
 {items.filter(p=>!admin||(!p.is_active&&p.media_review_status==='pending')).map(p=><article key={p.id} className={panel}><b>{p.title} · {p.city}</b><p>{p.listing_type} · {p.is_active?'Published':p.media_review_status}</p>{admin&&<><Link href={'/list-property/'+p.id+'/edit'}>Review listing · </Link>{action('Approve property',{action:'publish',id:p.id})}</>}{expert&&<><Link href={'/property/'+p.id}>View property · </Link>{data.rows.some(r=>r.kind==='catalog'&&r.body.property===p.id)?'In My Catalog':action('Add to My Catalog',{id:p.id},'catalog')}</>}</article>)}</details>}
 {(partner||admin||expert)&&<details open className={panel}><summary>{partner?'Referral progress':'Buyer Requirement Board'}</summary>
 {data.leads.filter(l=>!partner||l.partner===code).map(l=>{
 const raw=data.rows.find(r=>r.id===l.id)?.body
 const price=data.rates?.[l.category+l.tier]??(l.category==='Rent'?199:l.category==='Luxury'?699:399)
 return <article key={l.id} className={panel}><strong>{l.title} · {l.city}</strong><p>Buyer #{l.id.slice(-4)} · {l.category} {l.budget} {!partner&&l.tier}</p>
 {partner&&<ol className="grid grid-cols-5 text-xs">{['Received','Approved','Scheduled','Visited','Closed'].map((s,i)=><li className={'break-words border-t-4 pt-2 '+(i<=steps.indexOf(l.state)?'border-orange-500':'border-slate-200')} key={s}>{s}</li>)}</ol>}
 {admin&&<><p>{raw?.name} · {raw?.phone} · {raw?.timeline} · {raw?.funding} · {raw?.partner||'Direct'} · {l.state}</p>{l.state==='pending'?action('Approve requirement',{action:'approve',id:l.id}):steps.indexOf(l.state)<4&&action('Mark '+steps[steps.indexOf(l.state)+1],{action:'advance',id:l.id})}</>}
 {expert&&(l.phone?<div className="flex flex-wrap gap-2"><a className={button} href={'tel:+91'+l.phone}>Call Buyer</a><a className={button} href={'https://wa.me/91'+l.phone+'?text='+encodeURIComponent('Hello, I am following up on your Orenzaa enquiry for '+l.title+'. Is this a good time to talk?')}>WhatsApp Intro</a></div>:l.state!=='approved'?'Unavailable':l.unlocks>=3?'Fully claimed':action('Unlock · '+money(price)+' · '+(3-l.unlocks)+' left',{id:l.id,price},'unlock'))}</article>
 })}</details>}
 <details className={panel}><summary>{admin?'Master ledger':mode==='customer'?'Rent Agreement orders':'Wallet history'} · {orders.length}</summary>
 {orders.map(r=><article className="break-words border-t py-3" key={r.id}>{new Date(r.created).toLocaleDateString('en-IN')} · {r.body.product||r.kind} · {money(r.amount)} · {r.state} {r.body.payment} {r.body.reference}
 {admin&&<><p>{data.users?.find(u=>u.id===r.uid)?.name} · {r.uid}</p>{r.state!=='completed'&&(r.kind==='withdraw'||r.body.product==='agreement')&&form('Mark completed',<input name="reference" required placeholder="UTR or delivery reference"/>,{action:'complete',id:r.id})}</>}</article>)}</details>
 </section>
}
