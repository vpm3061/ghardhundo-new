import Market from '@/components/Market'
import Navbar from '@/components/Navbar'
import {createClient} from '@/lib/supabase/server'
import {redirect} from 'next/navigation'
export default async function Owner(){
 if(!(await (await createClient()).auth.getUser()).data.user)redirect('/login?redirect=/owner')
 return <><Navbar/><main className="mx-auto max-w-3xl p-5"><h1 className="text-2xl font-bold">Property Owner &amp; Builder</h1><Market mode="owner"/></main></>
}