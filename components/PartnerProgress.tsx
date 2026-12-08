import {PARTNER_STAGES,partnerStage} from '@/lib/partner'

export default function PartnerProgress({stage}:{stage:string}) {
 const current=partnerStage(stage),index=PARTNER_STAGES.indexOf(current)
 return <div className="py-3" data-partner-progress>
  <div role="progressbar" aria-label="Referral progress" aria-valuemin={1} aria-valuemax={5} aria-valuenow={index+1} aria-valuetext={`Step ${index+1} of 5: ${current}`} className="relative">
   <div aria-hidden="true" className="absolute left-[10%] right-[10%] top-4 h-1 -translate-y-1/2 rounded-full bg-slate-200">
    <div className="h-full rounded-full bg-green-600 transition-all duration-500 motion-reduce:transition-none" style={{width:`${index/4*100}%`}}/>
   </div>
   <ol className="relative grid grid-cols-5 gap-1">
    {PARTNER_STAGES.map((label,i)=><li key={label} aria-current={i===index?'step':undefined} className="min-w-0 text-center">
     <span aria-hidden="true" className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold ${i<=index?'border-green-600 bg-green-600 text-white':'border-slate-200 bg-white text-slate-400'} ${i===index?'ring-4 ring-green-100':''}`}>{i<index||index===4?'✓':i+1}</span>
     <span className={`mt-3 block text-[10px] font-medium leading-4 sm:text-xs ${i<=index?'text-green-900':'text-slate-500'}`}>{label}</span>
    </li>)}
   </ol>
  </div>
 </div>
}
