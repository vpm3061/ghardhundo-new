import { createClient } from '@/lib/supabase/server'
import PropertyOperations from './PropertyOperations'
import type {AdminCommand} from '@/lib/admin-command'
import PropertiesManageClient from './PropertiesManageClient'
import type { Property } from '@/lib/supabase/types'

export default async function AdminPropertiesPage() {
  const supabase = await createClient()
  const { data: properties } = await supabase
    .from('properties')
    .select('*')
    .order('created_at', { ascending: false })

  const {data:command,error}=await supabase.rpc('get_admin_command')
  if(error)throw new Error('Unable to load expert assignments')
  return (
    <div>
      <h1 className="font-heading text-2xl font-700 mb-6">Property Management</h1>
      <PropertyOperations properties={(properties||[]) as Property[]} experts={(command as AdminCommand).experts}/>
      <PropertiesManageClient properties={(properties || []) as Property[]} />
    </div>
  )
}
