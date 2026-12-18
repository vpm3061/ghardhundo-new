'use client'
import {createContext,useContext,useState} from 'react'
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {createClient} from '@/lib/supabase/client'
import toast from 'react-hot-toast'

const navigation={
 admin:['Overview','Leads','People','Ledger','Tools'],
 expert:['Leads','Listings','Catalog','Wallet','Profile'],
 partner:['Share','Leads','Wallet','Learning','Profile'],
 customer:['Saved','Enquiries','Orders','Profile'],
 owner:['Listings','Add property','Payments','Profile']
}
const badges={admin:'Admin Panel',expert:'Property Expert',partner:'Seller Partner',customer:'Customer',owner:'Owner / Builder'}
export type Mode=keyof typeof navigation
export const Section=createContext('')
export function Panel({name,children}:{name:string,children:React.ReactNode}){
 const active=useContext(Section)
 return <div hidden={!!active&&active!==name} className="space-y-4">{children}</div>
}
export function useDashboard(mode:Mode){
 const path=usePathname()
 const [choice,set]=useState('')
 const sub=mode==='admin'&&path&&path!=='/admin'
 const current=sub?path.startsWith('/admin/leads')?'Leads':path.startsWith('/admin/deals')?'Ledger':/^\/admin\/(properties|experts|builders|partners|verifications)/.test(path)?'People':'Tools':choice||navigation[mode][0]
 return {current,sub,select:set}
}
const icons=['M3 6h18v14H3z M3 6l14-4v4 M21 11h-6v4h6','M3 20V10h4v10z M10 20V4h4v16z M17 20v-7h4v7z','M4 3h16v18H4z M8 9h8 M8 14l3 3 5-6']
export default function Dashboard({mode,nav,stats,children}:{mode:Mode,nav:ReturnType<typeof useDashboard>,stats:[string,string|number][],children:React.ReactNode}){
 const logout=async()=>{const {error}=await createClient().auth.signOut();if(error)toast.error(error.message);else location.assign('/login')}
 return <div className="min-h-screen bg-[#F4F6FA] text-[#0F172A]">
 <header className="sticky top-0 z-40 bg-[#0F172A] text-white shadow-md">
 <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:gap-5 sm:px-6">
 <Link href="/" className="min-w-0 rounded-lg bg-white px-2 py-1"><img src="/orenzaa-brand.svg" alt="Orenzaa — REAL ESTATE AND PROPTECH" width={270} height={64} className="h-auto w-28 max-w-full object-contain sm:w-48"/></Link>
 <span className="rounded-full bg-amber-300 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-slate-950 sm:px-4 sm:text-xs">{badges[mode]}</span>
 <Link className="ml-auto hidden text-sm sm:block" href="/properties">Browse properties</Link>
 <button className="ml-auto rounded-lg border border-slate-600 px-2 py-2 text-xs sm:ml-0 sm:px-4" onClick={logout}>Sign out</button>
 </div></header>
 <main className="mx-auto max-w-6xl space-y-5 px-3 py-5 sm:px-6 sm:py-8">
 <h1 className="sr-only">{badges[mode]} dashboard</h1>
 <div className="grid grid-cols-3 gap-2 sm:gap-5">{stats.map(([label,value],i)=><article key={label} className="min-w-0 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm sm:p-6">
 <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3"><svg viewBox="0 0 24 24" aria-hidden="true" className="size-7 rounded-lg bg-amber-50 p-1 text-amber-700 sm:size-10 sm:p-2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d={icons[i]}/></svg><h2 className="min-h-8 text-[11px] font-semibold text-slate-600 sm:min-h-0 sm:text-sm">{label}</h2></div>
 <p className="mt-2 break-words text-lg font-extrabold tabular-nums tracking-tight sm:text-3xl">{value}</p></article>)}</div>
 <nav className="grid auto-cols-fr grid-flow-col rounded-2xl border border-slate-100 bg-white p-1 shadow-sm" aria-label="Dashboard">
 {navigation[mode].map(name=><button key={name} type="button" aria-pressed={nav.current===name} onClick={()=>{nav.select(name);if(nav.sub)location.assign('/admin?tab='+name)}} className={'rounded-xl py-3 text-[10px] font-semibold sm:text-sm '+(nav.current===name?'bg-slate-900 text-amber-300':'text-slate-600 hover:bg-slate-100')}>{name}</button>)}</nav>
 <Section.Provider value={nav.current}>{children}</Section.Provider>
 </main></div>
}
