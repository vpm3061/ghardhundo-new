import {createClient} from '@/lib/supabase/server'
import ExpertReview from './ExpertReview'

export default async function ExpertsPage(){
 const {data,error}=await (await createClient()).rpc('admin_experts')
 if(error)throw new Error('Unable to load dealers')
 return <ExpertReview experts={data||[]}/>
}
