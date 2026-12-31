import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { GoogleButton } from '@/components/GoogleEntry'
export const metadata = { title: 'Share & Earn | Orenzaa Seller Partners' }
export default async function Earn() {
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  const partner =
    user &&
    (
      await db
        .from('profiles')
        .select('is_partner')
        .eq('id', user.id)
        .maybeSingle()
    ).data?.is_partner
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-5 text-slate-900">
      <header className="mx-auto mb-6 flex max-w-4xl items-center justify-between">
        <Link href="/">
          <img className="w-36" src="/orenzaa-brand.svg" alt="Orenzaa" />
        </Link>
        <Link href="/properties" className="text-sm font-semibold">
          Browse properties
        </Link>
      </header>
      <section className="mx-auto max-w-4xl overflow-hidden rounded-3xl bg-white shadow-lg md:grid md:grid-cols-2">
        <div className="bg-slate-900 p-6 text-white sm:p-10">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-amber-300">
            Seller Partner Programme
          </p>
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
            Earn by sharing properties
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-200">
            Share your personal catalogue on WhatsApp or social media. Track
            referrals and rewards from your phone.
          </p>
          <p className="mt-4 font-semibold text-amber-300">
            Free to join · No upfront payment
          </p>
        </div>
        <div className="space-y-4 p-6 sm:p-9">
          {user ? (
            <Link
              href="/partner"
              className="block rounded-xl bg-emerald-700 p-4 text-center font-bold text-white"
            >
              {partner
                ? 'Open Partner Dashboard'
                : 'Complete Partner Profile →'}
            </Link>
          ) : (
            <>
              <GoogleButton
                destination="/partner"
                label="Start Earning with Google"
              />
              <Link
                className="block text-center text-sm font-semibold underline"
                href="/login?redirect=/partner&email=1"
              >
                Continue with email
              </Link>
            </>
          )}
          <h2 className="pt-2 font-bold">How rewards work</h2>
          {[
            [
              '₹70',
              'Your share of each ₹99 priority dossier purchased through your referral. Orenzaa retains ₹29.',
            ],
            ['30%', 'Of each dealer unlock fee on your referred leads. For example, a ₹399 unlock earns you ₹119.70.'],
            [
              '₹500',
              'Monthly bonus for new partners with five distinct paid dossier buyers and ₹2,500 in referral revenue from dossiers and dealer unlocks.',
            ],
          ].map(([n, t]) => (
            <div className="flex gap-3 border-t pt-3" key={n}>
              <strong className="w-16 shrink-0 text-xl text-emerald-700">
                {n}
              </strong>
              <p className="text-sm text-slate-700">{t}</p>
            </div>
          ))}
          <p className="text-xs leading-5 text-slate-500">
            Rewards depend on qualifying activity. Withdraw from ₹500 after KYC
            verification. No KYC needed to start sharing.
          </p>
        </div>
      </section>
    </main>
  )
}
