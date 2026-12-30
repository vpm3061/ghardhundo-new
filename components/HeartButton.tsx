'use client'
import { useEffect, useState, useTransition } from 'react'
import { googleEntry } from './GoogleEntry'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'

interface Props {
  propertyId: string
  userId?: string
  initialSaved?: boolean
  size?: number
}

export default function HeartButton({
  propertyId,
  userId,
  initialSaved = false,
  size = 18,
}: Props) {
  const [saved, setSaved] = useState(initialSaved)
  const [isPending, start] = useTransition()

  useEffect(() => {
    setSaved(initialSaved)
  }, [initialSaved])
  async function persist(uid: string, remove: boolean) {
    const table = createClient().from('saved_properties')
    const { error } = remove
      ? await table.delete().eq('user_id', uid).eq('property_id', propertyId)
      : await table.insert({ user_id: uid, property_id: propertyId })
    if (error && error.code !== '23505') {
      toast.error('Could not update saved properties. Please retry.')
      return
    }
    setSaved(!remove)
    if (!remove) toast.success('Property saved')
  }
  useEffect(() => {
    if (
      !userId ||
      location.pathname !== '/property/' + propertyId ||
      new URLSearchParams(location.search).get('save') !== '1'
    )
      return
    const key = 'orenzaa:save:' + propertyId
    const until = Number(sessionStorage.getItem(key))
    sessionStorage.removeItem(key)
    window.history.replaceState(window.history.state, '', location.pathname)
    if (until > Date.now() && !initialSaved) start(() => persist(userId, false))
  }, [propertyId, userId, initialSaved])
  const toggle = () =>
    start(async () => {
      if (userId) return persist(userId, saved)
      try {
        sessionStorage.setItem(
          'orenzaa:save:' + propertyId,
          String(Date.now() + 15 * 60 * 1000),
        )
        await googleEntry('/property/' + propertyId + '?save=1')
      } catch {
        toast.error(
          'Could not open Google. Please enable browser storage or log in first.',
        )
      }
    })

  return (
    <button
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        toggle()
      }}
      disabled={isPending}
      suppressHydrationWarning
      aria-label={saved ? 'Unsave property' : 'Save property'}
      className="flex items-center justify-center rounded-full transition-all disabled:opacity-50"
      style={{
        width: size + 16,
        height: size + 16,
        background: saved ? 'rgba(239,68,68,0.10)' : 'rgba(255,255,255,0.85)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        border: `1px solid ${saved ? 'rgba(239,68,68,0.35)' : '#E5E7EB'}`,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={saved ? '#EF4444' : 'none'}
        stroke={saved ? '#EF4444' : '#9CA3AF'}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
      </svg>
    </button>
  )
}
