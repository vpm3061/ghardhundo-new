'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { safeReturnPath } from '@/lib/auth-redirect'
import toast from 'react-hot-toast'

export async function googleEntry(destination: string) {
  const target = safeReturnPath(destination, location.origin) || '/'
  const redirectTo = new URL('/auth/callback', location.origin)
  redirectTo.searchParams.set('redirect', target)
  const { error } = await createClient().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: redirectTo.href },
  })
  if (error) throw error
}
export function GoogleButton({
  destination = '',
  label = 'Continue with Google',
}: {
  destination?: string
  label?: string
}) {
  const [busy, set] = useState(false)
  return (
    <button
      type="button"
      disabled={busy}
      className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-bold text-slate-900 shadow-sm hover:bg-slate-50"
      onClick={async () => {
        set(true)
        try {
          await googleEntry(destination)
        } catch {
          toast.error('Could not open Google. Please retry or use email.')
          set(false)
        }
      }}
    >
      <span aria-hidden className="text-lg font-black text-blue-600">
        G
      </span>
      {busy ? 'Opening Google…' : label}
    </button>
  )
}
export function LoginMenu() {
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        className="min-h-11 rounded-xl bg-slate-900 px-2 text-xs font-bold text-white sm:px-4"
        onClick={() => ref.current?.showModal()}
      >
        Login / Sign Up
      </button>
      <dialog
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl p-6 text-left text-slate-900 shadow-xl backdrop:bg-slate-950/50"
        ref={ref}
        aria-label="Orenzaa login"
      >
        <div className="flex items-center justify-between">
          <strong className="text-lg">Welcome to Orenzaa</strong>
          <button
            aria-label="Close"
            onClick={() => ref.current?.close()}
            className="size-11 text-2xl"
          >
            ×
          </button>
        </div>
        <p className="mb-5 text-sm text-slate-600">
          Sign in or create your account.
        </p>
        <GoogleButton />
        <Link
          href="/login?email=1"
          className="my-3 block rounded-xl bg-slate-100 p-3 text-center text-sm font-semibold"
        >
          Continue with email
        </Link>
        <div className="flex justify-between border-t pt-4 text-sm font-semibold">
          <Link href="/earn" className="text-emerald-700">
            Seller Partner
          </Link>
          <Link href="/login?redirect=/expert">Dealer Login</Link>
        </div>
      </dialog>
    </>
  )
}
