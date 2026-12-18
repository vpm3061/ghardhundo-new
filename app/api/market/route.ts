import {createClient} from '@/lib/supabase/server'
import {cookies} from 'next/headers'
import Razorpay from 'razorpay'
import {createHmac} from 'node:crypto'
export async function POST(req:Request){
 try{
 if(req.headers.get('origin')!==new URL(req.url).origin)throw Error('Invalid origin')
 const b=await req.json(),db=await createClient()
 if(b.action==='enquire'){
 const {error}=await db.rpc('marketplace',{op:'enquire',b:{...b,token:(await cookies()).get('orenzaa_attribution')?.value}})
 if(error)return Response.json({error:error.message},{status:400})
 return Response.json({ok:true})
 }
 const {data:{user}}=await db.auth.getUser()
 if(!user)return Response.json({error:'Sign in to continue'},{status:401})
 const key=process.env.RAZORPAY_KEY_ID?.trim(),secret=process.env.RAZORPAY_KEY_SECRET?.trim()
 if(!key||!secret||!process.env.MARKET_SIGNING_KEY)throw Error()
 const api=new Razorpay({key_id:key,key_secret:secret})
 if(b.action==='order'){
 const amount=b.product==='boost'?299:b.product==='agreement'?799:b.product==='recharge'?Number(b.amount):0
 if(!Number.isInteger(amount)||amount<1||amount>100000)throw Error()
 const {data:blocked,error}=await db.rpc('marketplace',{op:'blocked'})
 if(error||blocked)throw Error()
 if(b.product==='boost'){
 const {data}=await db.from('properties').select('id').eq('id',b.id).eq('created_by',user.id).single()
 if(!data)throw Error()
 }
 const order=await api.orders.create({amount:amount*100,currency:'INR',notes:{uid:user.id,product:b.product,property:b.id||''}})
 return Response.json({key,order_id:order.id,amount:order.amount,currency:'INR'})
 }
 const {razorpay_order_id:id,razorpay_payment_id:payment,razorpay_signature:sig}=b
 if(createHmac('sha256',secret).update(id+'|'+payment).digest('hex')!==sig)throw Error()
 const [o,p]=await Promise.all([api.orders.fetch(id),api.payments.fetch(payment)])
 if(o.notes?.uid!==user.id||p.order_id!==id||p.status!=='captured'||p.currency!=='INR'||Number(o.amount)!==Number(p.amount))throw Error()
 const {error}=await db.rpc('marketplace',{op:'payment',b:{payment,order:id,id:o.notes.property||null,product:o.notes.product,amount:Number(p.amount)/100,secret:process.env.MARKET_SIGNING_KEY.trim()}})
 if(error)throw Error()
 return Response.json({ok:true})
 }catch{return Response.json({error:'Unable to confirm checkout. If charged, keep your payment reference and retry verification.'},{status:400})}
}
