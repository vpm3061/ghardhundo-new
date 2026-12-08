import { createClient } from '@/lib/supabase/server'
import Navbar from '@/components/Navbar'
import MobileNav from '@/components/MobileNav'
import AIQuestionnaire from '@/components/AIQuestionnaire'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Property Requirements',
  description: 'Answer 4 quick steps and get matched with premium properties across India.',
}

export default async function AIMatchPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()


  return (
    <>
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8 pb-28 md:pb-12">
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-700 tracking-wider uppercase mb-4"
            style={{ background: 'rgba(251,146,60,0.08)', border: '1px solid rgba(251,146,60,0.15)', color: '#FB923C' }}>
            Your Property Requirements
          </div>
          <h1 className="font-heading text-3xl font-800 text-[#111827] mb-2">
            Find your ideal property
          </h1>
          <p className="text-[#6B7280] text-sm">
            Four quick steps · Your requirement and preferred visit slot
          </p>
        </div>

        <AIQuestionnaire userId={user?.id || null} />
      </main>
      <MobileNav />
    </>
  )
}
