import {createClient} from '@/lib/supabase/server'
import ExpertReview from './ExpertReview'
export default async function ExpertsPage(){const {data,error}=await (await createClient()).from('profiles').select('id,full_name,email,phone,city,rera_number,verification_status').or('expert_registered.eq.true,role.in.(expert,dealer)');if(error)throw new Error('Unable to load experts');return <ExpertReview experts={data||[]}/>}
