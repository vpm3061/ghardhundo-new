import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
export async function middleware() {
 const db=await createClient()
 const {data,error}=await db.rpc('marketplace',{op:'blocked'})
 if(error)return new NextResponse('Unable to check account access. Please retry.',{status:503})
 if(data)return new NextResponse('Your account is suspended. Contact Orenzaa for help.',{status:403})
 return NextResponse.next()
}
export const config={matcher:['/admin/:path*','/expert/:path*','/owner/:path*','/builder/:path*','/partner/:path*','/profile/:path*','/list-property/:path*','/visits/:path*']}
