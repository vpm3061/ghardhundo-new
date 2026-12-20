import {NextResponse,type NextRequest} from 'next/server'
import {createClient} from '@/lib/supabase/server'
import {roleGate} from '@/lib/account-home'

export async function middleware(request:NextRequest){
 const db=await createClient()
 const {data:{user}}=await db.auth.getUser()
 if(!user)return NextResponse.next()
 const {data,error}=await db.rpc('marketplace',{op:'blocked'})
 if(error)return new NextResponse('Unable to check account access. Please retry.',{status:503})
 if(data)return new NextResponse('Your account is suspended. Contact Orenzaa for help.',{status:403})
 if(user.email===(process.env.NEXT_PUBLIC_ADMIN_EMAIL||'tellitorg1@gmail.com'))return NextResponse.next()
 const profile=await db.from('profiles').select('role,signup_role,is_partner,expert_registered').eq('id',user.id).single()
 if(profile.error)return new NextResponse('Unable to check your role. Please retry.',{status:503})
 if(request.nextUrl.pathname.startsWith('/owner')){
  const result=await db.rpc('marketplace',{op:'roles'})
  if(result.data?.owner)return NextResponse.next()
 }
 const next=roleGate(profile.data,request.nextUrl.pathname)
 return next?NextResponse.redirect(new URL(next,request.url)):NextResponse.next()
}
export const config={matcher:['/admin/:path*','/expert/:path*','/owner/:path*','/builder/:path*','/partner/:path*','/profile/:path*','/list-property/:path*','/visits/:path*']}
