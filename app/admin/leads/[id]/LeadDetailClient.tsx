'use client'
import { useState, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const STATUS_OPTIONS = ['New', 'Visit Fixed', 'Visited', 'Deal Done', 'Not Interested'] as const
type LeadStatus = typeof STATUS_OPTIONS[number]

const STATUS_STYLES: Partial<Record<LeadStatus, { bg: string; color: string; border: string }>> = {
  'New':            { bg: 'rgba(0,0,0,0.03)', color: '#6B7280', border: 'rgba(0,0,0,0.06)' },
  'Visit Fixed':    { bg: 'rgba(251,146,60,0.08)',   color: '#FB923C', border: 'rgba(251,146,60,0.25)'   },
  'Deal Done':      { bg: 'rgba(16,185,129,0.1)',   color: '#22C55E', border: 'rgba(16,185,129,0.3)'   },
  'Not Interested': { bg: 'rgba(239,68,68,0.08)',   color: '#EF4444', border: 'rgba(239,68,68,0.25)'   },
}

export default function LeadDetailClient({ leadId, currentStatus }: { leadId: string; currentStatus: LeadStatus }) {
  const [status, setStatus] = useState<LeadStatus>(currentStatus)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const [error, setError] = useState('')

  const updateStatus = (newStatus: LeadStatus) => {
    startTransition(async () => {
      setError('')
      const { error } = await createClient().rpc('admin_lead_update',{target:leadId,new_status:newStatus,expert:null,assign_expert:false})
      if (error) { setError('Could not update the lead status. Please try again.'); return }
      setStatus(newStatus)
      router.refresh()
    })
  }

  return (
    <div>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <div className="text-xs text-[#6B7280] mb-3 font-600 uppercase tracking-wider">Update Status</div>
      <div className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map(s => {
          const ss = STATUS_STYLES[s] || STATUS_STYLES.New!
          const active = status === s
          return (
            <button key={s} onClick={() => updateStatus(s)} disabled={isPending} suppressHydrationWarning
              className="text-xs px-3.5 py-1.5 rounded-full font-600 border transition-all disabled:opacity-40"
              style={{
                background: active ? ss.bg : 'transparent',
                color: active ? ss.color : '#9CA3AF',
                borderColor: active ? ss.border : 'rgba(0,0,0,0.05)',
              }}>
              {active && '✓ '}{s==='Visit Fixed'?'Visit Scheduled':s==='Deal Done'?'Deal Closed':s}
            </button>
          )
        })}
      </div>
    </div>
  )
}
