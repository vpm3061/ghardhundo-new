'use client'
import Link from 'next/link'
import {usePathname} from 'next/navigation'
export default function InventoryTabs(){const path=usePathname();if(!['/admin/properties','/admin/experts','/admin/partners','/admin/verifications','/admin/builders'].some(p=>path.startsWith(p)))return null;return <nav aria-label="Inventory sections" className="mb-6 flex flex-wrap gap-2">{[['/admin/properties','Properties'],['/admin/experts','Property Experts'],['/admin/partners','Orenzaa Partners']].map(([href,label])=><Link key={href} href={href} className={`rounded-full border px-4 py-2 text-sm ${path.startsWith(href)?'border-orange-300 bg-orange-50 text-orange-900':'bg-white'}`}>{label}</Link>)}</nav>}
