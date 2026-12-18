import Market from '@/components/Market'
import Navbar from '@/components/Navbar'
import {createClient} from '@/lib/supabase/server'
import {redirect} from 'next/navigation'
export default async function Owner(){
 if(!(await (await createClient()).auth.getUser()).data.user)redirect('/login?redirect=/owner')
 return <Market mode="owner"/>
}