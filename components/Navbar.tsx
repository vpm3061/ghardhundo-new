'use client'
import { dashboardFor } from '@/lib/account-home'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useState, useEffect } from 'react'

export default function Navbar() {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)
  const [profile, setProfile] = useState<{
    signup_role: string | null
    role: string
    expert_registered: boolean
    is_partner: boolean
    avatar_url: string | null
    full_name: string | null
  } | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      setUser(user)
      supabase
        .from('profiles')
        .select(
          'signup_role, role, expert_registered, is_partner, avatar_url, full_name',
        )
        .eq('id', user.id)
        .single()
        .then(({ data }) => setProfile(data))
    })
  }, [])

  const isAdmin = user?.email === 'tellitorg1@gmail.com'
  const dashboardHref = isAdmin
    ? '/admin'
    : profile
      ? dashboardFor(profile)
      : '/onboarding'

  return (
    <header className="sticky top-0 z-40 border-b border-slate-100 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Link href="/">
          <img
            src="/orenzaa-brand.svg"
            alt="Orenzaa"
            className="w-32 sm:w-48"
          />
        </Link>
        <nav className="order-last flex w-full gap-5 overflow-x-auto whitespace-nowrap text-sm font-semibold text-slate-800 lg:order-none lg:w-auto">
          {[
            ['Buy', '/properties'],
            ['Rent', '/properties?intent=rent'],
            ['Post Requirement', '/requirement'],
            ['E-Stamp Rent Agreement @ ₹799', '/agreement'],
          ].map(([name, url]) => (
            <Link className="py-3 hover:text-amber-700" key={name} href={url}>
              {name}
            </Link>
          ))}
        </nav>
        <Link
          className="rounded-xl bg-slate-900 px-3 py-3.5 text-xs font-bold text-white"
          href={user ? dashboardHref : '/login'}
        >
          {user ? 'My Dashboard' : 'Partner / Dealer Login'}
        </Link>
      </div>
    </header>
  )
}
