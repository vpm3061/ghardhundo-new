import type {SupabaseClient,User} from '@supabase/supabase-js'

export type RoleProfile={
 signup_role:string|null
 role:string
 is_partner:boolean
 expert_registered:boolean
}

export function dashboardFor(p:RoleProfile){
 if(p.signup_role==='customer')return '/profile'
 if(p.signup_role==='partner'&&p.is_partner)return '/partner'
 if(p.signup_role==='owner'||p.signup_role==='builder')return '/owner'
 if(p.expert_registered)return '/expert'
 if(p.is_partner)return '/partner'
 if(p.role==='builder')return '/owner'
 return '/onboarding'
}

export function roleGate(p:RoleProfile,path:string){
 const area=path.split(/[/?#]/)[1]
 if(area==='expert'&&!p.expert_registered)return '/onboarding?role=expert'
 if(area==='partner'&&!p.is_partner)return '/onboarding?role=partner'
 if(area==='owner'&&p.signup_role!=='owner'&&p.signup_role!=='builder'&&p.role!=='builder')return '/onboarding?role=owner'
 if(area==='builder'&&p.role!=='builder')return '/onboarding?role=owner'
 if(area==='list-property'&&!p.expert_registered&&p.role!=='builder')return '/onboarding?role=expert'
 if(dashboardFor(p)==='/onboarding')return '/onboarding'
 return null
}

export async function accountHome(db:SupabaseClient,user:User,requested?:string|null,finishEmailSignup=false){
 if(requested&&/^\/property\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\?save=1$/i.test(requested))return requested
 if(user.email===(process.env.NEXT_PUBLIC_ADMIN_EMAIL||'tellitorg1@gmail.com'))return '/admin'
 const {data:p,error}=await db.from('profiles').select('role,signup_role,is_partner,expert_registered').eq('id',user.id).single()
 if(error||!p)return '/onboarding'
 const home=dashboardFor(p)
 if(finishEmailSignup&&home==='/onboarding'&&user.user_metadata?.onboarding){
  const {data:removed,error:checkError}=await db.rpc('my_expert_removed')
  if(removed||checkError)return '/onboarding'
  const result=await db.rpc('finish_signup',{form:user.user_metadata.onboarding})
  return result.error?'/onboarding':result.data as string
 }
 if(!requested||requested==='/')return home
 if(requested.startsWith('/onboarding'))return home
 return roleGate(p,requested)||requested
}
