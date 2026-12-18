'use client'
import Market from '@/components/Market'
import InventoryTabs from './InventoryTabs'
import StatusRefresh from '@/components/StatusRefresh'
import AdminLeadAlerts from '@/components/AdminLeadAlerts'
export default function AdminLayoutClient({children}:{children:React.ReactNode,userEmail:string}){
 return <Market mode="admin"><StatusRefresh/><AdminLeadAlerts/><InventoryTabs/>{children}</Market>
}
