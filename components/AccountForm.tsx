'use client'
import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { safeReturnPath } from '@/lib/auth-redirect'
import { accountHome } from '@/lib/account-home'
import { GoogleButton } from './GoogleEntry'
import { PARTNER_TERMS } from '@/lib/partner'

export default function AccountForm({ signup = false }: { signup?: boolean }) {
  const params = useSearchParams()
  const requested = params.get('redirect') || ''
  const [role, choose] = useState(
    params.get('role') ||
      (
        {
          '/owner': 'owner',
          '/partner': 'partner',
          '/expert': 'expert',
        } as Record<string, string>
      )[requested] ||
      '',
  )
  const specific =
    !!role &&
    ['partner', 'expert', 'owner'].includes(role) &&
    (params.has('role') ||
      ['/partner', '/owner', '/expert'].includes(requested))
  const [emailOpen, setEmailOpen] = useState(
    params.get('email') === '1' || signup,
  )
  const [removed, setRemoved] = useState(false)
  const [builder, toggle] = useState(false),
    [pending, wait] = useState(false),
    [sent, confirm] = useState(false)
  const [account, load] = useState<{
    email: string
    name: string
    mobile: string
  } | null>()
  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(async ({ data: { user } }) => {
        if (!user) {
          load(null)
          return
        }
        const { data } = await createClient()
          .from('profiles')
          .select('full_name,whatsapp_number,phone,signup_role')
          .eq('id', user.id)
          .maybeSingle()
        if (!signup) {
          location.assign(
            await accountHome(
              createClient(),
              user,
              safeReturnPath(requested, location.origin),
            ),
          )
          return
        }
        const removal = await createClient().rpc('my_expert_removed')
        if (removal.data) {
          setRemoved(true)
          choose((current) => (current === 'expert' ? '' : current))
        }
        load({
          email: user.email || '',
          name:
            data?.full_name ||
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            '',
          mobile: (data?.whatsapp_number || data?.phone || '').replace(
            /^\+91/,
            '',
          ),
        })
      })
  }, [signup, requested])
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    wait(true)
    const db = createClient()
    const { email, password, ...fields } = Object.fromEntries(
      new FormData(e.currentTarget),
    ) as Record<string, string>
    const form = {
      ...fields,
      ...(role === 'expert'
        ? { locations: fields.city + ', ' + fields.locations }
        : {}),
      kind: role === 'owner' && builder ? 'builder' : role,
    }
    try {
      if (signup && account) {
        const { data, error } = await db.rpc('finish_signup', { form })
        if (error) throw error
        location.assign(data)
        return
      }
      const { data, error } = signup
        ? await db.auth.signUp({
            email,
            password,
            options: {
              data: { full_name: fields.name, onboarding: form },
              emailRedirectTo: location.origin + '/auth/callback?signup=email',
            },
          })
        : await db.auth.signInWithPassword({ email, password })
      if (error) throw error
      if (!data.session || !data.user) {
        confirm(true)
        return
      }
      location.assign(
        await accountHome(
          db,
          data.user,
          signup ? null : safeReturnPath(requested, location.origin),
          signup,
        ),
      )
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      wait(false)
    }
  }
  const field = (
    label: string,
    name: string,
    type = 'text',
    value = '',
    required = true,
  ) => (
    <label className="block">
      {label}
      <input
        className="mt-1"
        name={name}
        type={type}
        defaultValue={value}
        required={required}
        maxLength={name === 'mobile' ? 10 : 128}
        minLength={
          name === 'password' && signup ? 8 : name === 'name' ? 2 : undefined
        }
        pattern={name === 'mobile' ? '[6-9][0-9]{9}' : undefined}
        placeholder={name === 'mobile' ? '10-digit Indian number' : undefined}
        autoComplete={
          type === 'password'
            ? signup
              ? 'new-password'
              : 'current-password'
            : name
        }
      />
    </label>
  )
  const dest =
    requested ||
    (
      { expert: '/expert', partner: '/partner', owner: '/owner' } as Record<
        string,
        string
      >
    )[role] ||
    ''
  const next = dest ? '?redirect=' + encodeURIComponent(dest) : ''
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-xl overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-200">
        <header className="border-b border-slate-100 bg-white p-6 text-center">
          <Link href="/">
            <img
              src="/orenzaa-brand.svg"
              alt="Orenzaa — REAL ESTATE AND PROPTECH"
              width={270}
              height={64}
              className="mx-auto mb-4 h-16 w-auto max-w-full object-contain"
            />
          </Link>
          <h1 className="text-2xl font-bold">
            {sent
              ? 'Check your inbox'
              : specific
                ? role === 'partner'
                  ? 'Seller Partner'
                  : role === 'expert'
                    ? 'Property Dealer'
                    : 'Owner / Builder'
                : signup
                  ? account
                    ? 'Complete your profile'
                    : 'Create your account'
                  : 'Welcome to Orenzaa'}
          </h1>
        </header>
        {sent ? (
          <p className="p-7">
            Confirm your email to open your dashboard. If you already have an
            account,{' '}
            <Link href="/login" className="underline">
              sign in
            </Link>
            .
          </p>
        ) : (
          <form
            onSubmit={submit}
            className="space-y-4 p-6 text-sm font-medium [&_input:not([type=checkbox])]:block [&_input:not([type=checkbox])]:w-full [&_input:not([type=checkbox])]:rounded-xl [&_input:not([type=checkbox])]:border [&_input:not([type=checkbox])]:p-3 [&_select]:mt-1 [&_select]:w-full [&_select]:rounded-xl [&_select]:border [&_select]:bg-white [&_select]:p-3"
          >
            {account === undefined ? (
              <p>Checking your session…</p>
            ) : (
              <>
                {!account && (
                  <>
                    <GoogleButton destination={dest} />
                    {!emailOpen && (
                      <button
                        type="button"
                        className="w-full rounded-xl bg-slate-100 p-3"
                        onClick={() => setEmailOpen(true)}
                      >
                        Continue with email
                      </button>
                    )}
                  </>
                )}
                {(account || emailOpen) && (
                  <>
                    {signup && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {field('Full Name', 'name', 'text', account?.name)}
                        {field(
                          'WhatsApp Mobile Number',
                          'mobile',
                          'tel',
                          account?.mobile,
                        )}
                      </div>
                    )}
                    {account ? (
                      <p>Signed in as {account.email}</p>
                    ) : (
                      <>
                        {field('Email', 'email', 'email')}
                        {field(
                          signup ? 'Password (8+ characters)' : 'Password',
                          'password',
                          'password',
                        )}
                      </>
                    )}
                    {signup && (
                      <>
                        {account && !specific && (
                          <p className="text-slate-600">
                            Choose your role and complete the form to open your
                            dashboard. Browsing properties does not assign a
                            role.
                          </p>
                        )}
                        {removed && (
                          <p className="rounded-xl bg-slate-100 p-3">
                            Your dealer access was removed. Only an
                            administrator can restore it. You can choose another
                            role below.
                          </p>
                        )}
                        {!specific && (
                          <label className="block">
                            Select Your Role
                            <select
                              required
                              value={role}
                              onChange={(e) => {
                                choose(e.target.value)
                                toggle(false)
                              }}
                            >
                              <option value="">Choose a role</option>
                              <option value="partner">Seller Partner</option>
                              <option disabled={removed} value="expert">
                                Property Dealer
                              </option>
                              <option value="owner">Owner / Builder</option>
                              <option value="customer">Customer</option>
                            </select>
                          </label>
                        )}
                        {role === 'partner' && (
                          <>
                            <label className="block">
                              Profession
                              <select
                                required
                                name="profession"
                                defaultValue=""
                              >
                                <option value="">Choose a profession</option>
                                {[
                                  'Retired Officer',
                                  'Bank Manager',
                                  'CA',
                                  'Loan Agent',
                                  'Homemaker',
                                  'Freelancer',
                                ].map((v) => (
                                  <option key={v}>{v}</option>
                                ))}
                              </select>
                            </label>
                            {field('City', 'city')}
                            <label className="block text-xs leading-5">
                              <input type="checkbox" required name="terms" />{' '}
                              {PARTNER_TERMS}{' '}
                              <Link
                                href="/privacy"
                                target="_blank"
                                className="underline"
                              >
                                Privacy Policy
                              </Link>
                            </label>
                          </>
                        )}
                        {role === 'expert' && (
                          <>
                            {field('Agency Name', 'business')}
                            {field('City', 'city')}
                            {field('Operating Areas / Pin Codes', 'locations')}
                            {field(
                              'RERA ID (optional)',
                              'registration',
                              'text',
                              '',
                              false,
                            )}
                          </>
                        )}
                        {role === 'owner' && (
                          <>
                            <div className="flex gap-2">
                              {['Individual Owner', 'Builder'].map((v, i) => (
                                <button
                                  type="button"
                                  key={v}
                                  aria-pressed={builder === !!i}
                                  onClick={() => toggle(!!i)}
                                  className={
                                    'flex-1 rounded-xl p-3 ' +
                                    (builder === !!i
                                      ? 'bg-amber-300'
                                      : 'bg-slate-100')
                                  }
                                >
                                  {v}
                                </button>
                              ))}
                            </div>
                            {builder && (
                              <>
                                {field('Company Name', 'business')}
                                {field('RERA ID', 'registration')}
                              </>
                            )}
                          </>
                        )}
                      </>
                    )}
                    <button
                      disabled={pending}
                      className="w-full rounded-xl bg-slate-900 p-3 font-bold text-white"
                    >
                      {pending
                        ? 'Please wait…'
                        : signup
                          ? account
                            ? role === 'partner'
                              ? 'Start Earning →'
                              : 'Open Dashboard'
                            : 'Create account'
                          : 'Sign in'}
                    </button>
                  </>
                )}
                {!account && (
                  <>
                    <Link
                      className="block text-center underline"
                      href={(signup ? '/login' : '/onboarding') + next}
                    >
                      {signup
                        ? 'Already registered? Sign in'
                        : 'Sign up with email'}
                    </Link>
                  </>
                )}
              </>
            )}
          </form>
        )}
      </div>
    </main>
  )
}
