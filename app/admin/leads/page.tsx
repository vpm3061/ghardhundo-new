import {createClient} from '@/lib/supabase/server'
import type {AdminCommand} from '@/lib/admin-command'
import CommandLeads from './CommandLeads'
export default async function AdminLeadsPage(){const {data,error}=await (await createClient()).rpc('get_admin_command');if(error)throw new Error('Unable to load enquiries');const d=data as AdminCommand;return <CommandLeads leads={d.leads} experts={d.experts}/>}
