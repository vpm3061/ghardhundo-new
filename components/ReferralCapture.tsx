'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { captureAttribution } from '@/lib/referral-client'
export default function ReferralCapture() {
  const pathname = usePathname()
  useEffect(() => { void captureAttribution().catch(() => {}) }, [pathname])
  return null
}
