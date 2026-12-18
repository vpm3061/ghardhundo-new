import type {SupabaseClient,User} from '@supabase/supabase-js'
export async function accountHome(db:SupabaseClient,user:User,requested?:string|null){
 if(user.email===(process.env.NEXT_PUBLIC_ADMIN_EMAIL||'tellitorg1@gmail.com'))return '/admin'
 const {data:p,error}=await db.from('profiles').select('role,signup_role,is_partner,expert_registered').eq('id',user.id).single()
 if(error)throw Error('Unable to load your profile. Please sign in again.')
 if(!p.signup_role&&user.user_metadata?.onboarding){
 const result=await db.rpc('finish_signup',{form:user.user_metadata.onboarding})
 return result.error?'/onboarding':result.data as string
 }
 if(requested&&requested!=='/')return requested
 if(p.signup_role)return ({expert:'/expert',partner:'/partner',builder:'/owner',owner:'/owner',customer:'/profile'} as Record<string,string>)[p.signup_role]||'/profile'
 return p.expert_registered?'/expert':p.is_partner?'/partner':p.role==='builder'?'/owner':'/profile'
}
