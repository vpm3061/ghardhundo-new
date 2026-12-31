'use client'
import { usePriceSheet } from '@/components/PriceSheet'
import Dashboard, { useDashboard, type Mode } from './Dashboard'
import toast from 'react-hot-toast'
import { useCallback, useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { captureAttribution } from '@/lib/referral-client'
import PhotoUpload from './PhotoUpload'
import Link from 'next/link'
import DiscoveryReport from './DiscoveryReport'
import QRCode from 'react-qr-code'

const button =
  'inline-block rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50'
const panel =
  'shadow-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-4'
const money = (n: number) => '₹' + Number(n).toLocaleString('en-IN')
type Fields = Record<string, string | number | boolean>
export function CaptureStore({ code }: { code: string }) {
  useEffect(() => {
    const url = new URL(location.href)
    url.searchParams.set('ref', code)
    history.replaceState(null, '', url)
    void captureAttribution().catch(() => {})
  }, [code])
  return null
}
export function Checkout({
  product,
  id,
  label,
  amount,
  onPaid,
}: {
  product: string
  id?: string
  label: string
  amount?: number
  onPaid?: () => void
}) {
  const [note, set] = useState(''),
    [busy, lock] = useState(false),
    [paid, finish] = useState(false)
  const key = 'checkout:' + product + ':' + (id || '')
  const [retry, setRetry] = useState(false)
  useEffect(() => {
    try {
      setRetry(!!sessionStorage.getItem(key))
    } catch {}
  }, [key])
  async function post(body: Fields) {
    const res = await fetch('/api/market', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.status === 401) {
      location.assign(
        '/login?redirect=' + encodeURIComponent(location.pathname),
      )
      throw Error('Sign in to continue')
    }
    const data = await res.json()
    if (!res.ok) throw Error(data.error)
    return data
  }
  async function verify(result: Fields) {
    try {
      sessionStorage.setItem(key, JSON.stringify(result))
      setRetry(true)
      await post({ ...result, product, id: id || '' })
      sessionStorage.removeItem(key)
      setRetry(false)
      finish(product !== 'recharge')
      set('Payment confirmed.')
      onPaid?.()
    } catch {
      set(
        'Payment pending verification. Click again to verify without paying again. Reference ' +
          result.razorpay_payment_id,
      )
    } finally {
      lock(false)
    }
  }
  const checkoutButton = useRef<HTMLButtonElement>(null)
  async function start() {
    const dialog = checkoutButton.current?.closest('dialog')
    function restore() {
      if (dialog?.isConnected && !dialog.open) dialog.showModal()
    }
    lock(true)
    set('')
    try {
      const pending = sessionStorage.getItem(key)
      if (pending) return await verify(JSON.parse(pending))
      if (!('Razorpay' in window))
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script')
          script.src = 'https://checkout.razorpay.com/v1/checkout.js'
          script.onload = () => resolve()
          script.onerror = () => reject(Error('Checkout unavailable'))
          document.head.append(script)
        })
      const order = await post({
        action: 'order',
        product,
        id: id || '',
        amount: amount || 0,
      })
      const Gateway = (
        window as unknown as {
          Razorpay: new (o: object) => { open: () => void }
        }
      ).Razorpay
      const gateway = new Gateway({
        ...order,
        name: 'Orenzaa',
        handler: (result: Fields) => {
          restore()
          void verify(result)
        },
        modal: {
          ondismiss: () => {
            restore()
            lock(false)
          },
        },
      })
      dialog?.close()
      gateway.open()
    } catch (e) {
      restore()
      set((e as Error).message)
      lock(false)
    }
  }
  return (
    <div>
      <button
        type="button"
        ref={checkoutButton}
        className={
          product === 'dossier'
            ? 'min-h-14 w-full rounded-xl bg-orange-700 px-3 py-4 text-base font-bold text-white shadow-md hover:bg-orange-800 disabled:opacity-60'
            : button
        }
        disabled={busy || paid}
        onClick={start}
      >
        {busy ? 'Processing…' : retry ? 'Retry verification' : label}
      </button>
      <p role="status">{note}</p>
    </div>
  )
}

type Item = {
  id: string
  uid: string
  kind: string
  state: string
  amount: number
  created: string
  body: Record<string, string>
}
type Listing = {
  id: string
  title: string
  listing_type: string
  is_active: boolean
  media_review_status: string
  city: string
  locality: string
}
type Snapshot = {
  progress?: {
    legacy: boolean
    buyers: number
    revenue: number
    visits: number
  }
  verifiedDealer?: boolean
  roles: Partial<Record<Mode, boolean>>
  counts?: Record<string, number>
  enquiries: {
    id: string
    title: string
    state: string
    paid: boolean
    official?: boolean
    downloaded: boolean
  }[]
  balance: number
  reward: number
  rows: Item[]
  rates: Record<string, number>
  users: {
    archived: boolean
    accountState: 'registered' | 'pending' | 'removed'
    id: string
    name: string
    blocked: boolean
    role: string
    partner: string
    kyc: string
  }[]
  leads: {
    eligible?: number
    earned?: number
    review?: boolean
    id: string
    title: string
    city: string
    state: string
    tier: string
    category: string
    budget: string
    whatsapp?: string
    phone: string
    paid: boolean
    exclusive: boolean
    credited: boolean
    timeline: string
    purpose: string
    funding: string
    unlocks: number
    partner: string
  }[]
}
function Tip({ row }: { row: Item }) {
  const video = row.body.video?.match(
    /^https:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/,
  )?.[1]
  return (
    <article className={panel}>
      <p>{row.body.title}</p>
      {video && (
        <iframe
          title={row.body.title}
          loading="lazy"
          className="aspect-video w-full"
          src={'https://www.youtube-nocookie.com/embed/' + video}
          allowFullScreen
        />
      )}
    </article>
  )
}
export default function Market({
  mode,
  code,
  children,
  saved = 0,
  enquiries = 0,
}: {
  mode: Mode
  code?: string
  children?: React.ReactNode
  saved?: number
  enquiries?: number
}) {
  const [query, search] = useState(''),
    [filter, setLeadFilter] = useState('All'),
    [people, findPerson] = useState('')
  const sheet = usePriceSheet()
  const nav = useDashboard(mode),
    tab = nav.current
  const [profile, identify] = useState<Record<string, string>>({})
  useEffect(() => {
    const requested = new URLSearchParams(location.search).get('tab') || ''
    const q =
      mode === 'admin'
        ? requested.slice(0, 1).toUpperCase() + requested.slice(1).toLowerCase()
        : requested
    if (
      mode === 'partner' &&
      new URLSearchParams(location.search).get('setup') === 'kyc'
    )
      nav.select('Wallet')
    if (
      mode === 'admin' &&
      q &&
      ['People', 'Tools', 'Leads', 'Ledger', 'Overview'].includes(q)
    )
      nav.select(q)
    const db = createClient()
    void db.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return
      const res = await db
        .from('profiles')
        .select(
          'full_name,email,city,business_name,operating_locations,signup_role,rera_number',
        )
        .eq('id', user.id)
        .single()
      identify(res.data || {})
    })
  }, [mode, nav.select])
  const seen = useRef<Set<string> | null>(null)
  const [data, save] = useState<Snapshot>(),
    [items, list] = useState<Listing[]>([]),
    [note, set] = useState(''),
    [amount, change] = useState(1000),
    [photos, upload] = useState<string[]>([]),
    [boost, offer] = useState(''),
    [busy, lock] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const admin = mode === 'admin',
    expert = mode === 'expert',
    partner = mode === 'partner',
    owner = mode === 'owner'
  const revision = useRef(0)
  const refresh = useCallback(async () => {
    const request = ++revision.current
    const db = createClient()
    const res = await db.rpc('marketplace', { op: 'view' })
    if (request !== revision.current) return
    if (res.error) {
      save(undefined)
      set(res.error.message)
      return
    }
    const ids: string[] = res.data.leads
      .filter(
        (l: Snapshot['leads'][number]) =>
          admin || (!l.phone && l.state === 'approved'),
      )
      .map((l: Snapshot['leads'][number]) => l.id)
    if (
      (admin || expert) &&
      seen.current &&
      ids.some((id) => !seen.current?.has(id))
    ) {
      toast.success('New callback request. Open Leads for details.')
      if ('Notification' in window && Notification.permission === 'granted')
        try {
          new Notification('Orenzaa · New callback request', {
            body: 'Open Leads to review.',
          })
        } catch {}
    }
    seen.current = new Set(ids)
    save(res.data)
    if (admin || expert || owner) {
      let q = db
        .from('properties')
        .select(
          'id,title,listing_type,is_active,media_review_status,city,locality',
        )
        .order('created_at', { ascending: false })
      if (owner) q = q.eq('created_by', (await db.auth.getUser()).data.user?.id)
      if (expert)
        q = q
          .eq('is_active', true)
          .eq('media_review_status', 'approved')
          .in('listing_type', ['owner', 'builder'])
      const result = await q
      if (request !== revision.current) return
      if (result.error) set(result.error.message)
      list(result.data || [])
    }
  }, [admin, expert, owner])
  useEffect(() => {
    const reload = () => {
      if (
        !document.hidden ||
        ((admin || expert) &&
          'Notification' in window &&
          Notification.permission === 'granted')
      )
        void refresh()
    }
    void refresh()
    const timer = setInterval(reload, 30000)
    if (admin) {
      window.addEventListener('orenzaa:experts-changed', reload)
      document.addEventListener('visibilitychange', reload)
    }
    return () => {
      clearInterval(timer)
      window.removeEventListener('orenzaa:experts-changed', reload)
      document.removeEventListener('visibilitychange', reload)
    }
  }, [refresh, admin, expert])
  async function run(op: string, b: object) {
    if (busy) return
    lock(true)
    try {
      const res = await createClient().rpc('marketplace', { op, b })
      set(res.error?.message || 'Saved successfully.')
      if (!res.error && op === 'profile') {
        const fields = b as Record<string, string>
        identify((old) => ({
          ...old,
          business_name: fields.business,
          city: fields.city,
          operating_locations: fields.locations,
          rera_number: fields.rera,
        }))
      }
      if (!res.error && op === 'submit') {
        await sheet.upload(res.data)
        offer(res.data)
        upload([])
        dialog.current?.showModal()
      }
      await refresh()
    } finally {
      lock(false)
    }
  }
  function action(label: string, b: Fields, op = 'admin') {
    return (
      <button disabled={busy} className={button} onClick={() => run(op, b)}>
        {label}
      </button>
    )
  }
  function form(
    label: string,
    fields: React.ReactNode,
    extra: Fields,
    op = 'admin',
  ) {
    return (
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void run(op, {
            ...extra,
            ...Object.fromEntries(new FormData(e.currentTarget)),
            ...(op === 'submit' ? { photos } : {}),
          })
        }}
      >
        {fields}
        <button className={button} disabled={busy}>
          {label}
        </button>
      </form>
    )
  }
  const cash = (
    <input
      required
      name="amount"
      placeholder="Amount in ₹"
      aria-label="Amount in rupees"
      type="number"
      min="1"
    />
  )
  useEffect(() => {
    if (note) {
      toast(note)
      set('')
    }
  }, [note])
  const [adding, show] = useState(false)
  const [kind, choose] = useState('')

  if (!data)
    return (
      <Dashboard
        mode={mode}
        nav={nav}
        stats={[
          ['Account', '…'],
          ['Activity', '…'],
          ['Updates', '…'],
        ]}
      >
        <p role="status">Loading dashboard…</p>
        {children}
      </Dashboard>
    )
  const url = 'https://orenzaa.com/c/' + code?.toLowerCase() + '?ref=' + code
  const orders = data.rows.filter(
    (r) =>
      (['credit', 'payment', 'withdraw', 'unlock'].includes(r.kind) ||
        (admin && ['bank', 'ads', 'refund'].includes(r.kind))) &&
      (!owner || r.body.product === 'boost') &&
      (!partner || ['credit', 'withdraw'].includes(r.kind)) &&
      (!expert || r.kind === 'unlock' || r.body.product === 'recharge') &&
      (mode !== 'customer' || r.body.product === 'agreement'),
  )
  const steps = [
    'Link Clicked',
    'Lead Locked',
    '₹99 Paid / Dealer Unlocked',
    'Reward Credited',
  ]
  const total = (product: string) =>
    orders.reduce(
      (n, r) =>
        n +
        (r.kind === 'payment' && r.body.product === product
          ? r.amount
          : r.kind === product
            ? product === 'unlock'
              ? -r.amount
              : r.amount
            : 0),
      0,
    )
  const pendingPay = orders
    .filter((r) => r.kind === 'withdraw' && r.state !== 'completed')
    .reduce((n, r) => n + Math.abs(r.amount), 0)
  const revenue =
    total('dossier') + total('unlock') + total('boost') + total('agreement')
  const paidOut = total('withdraw') - pendingPay
  const refunds = (product: string) =>
    orders
      .filter((r) => r.kind === 'refund' && r.body.product === product)
      .reduce((a, r) => a + r.amount, 0)
  const contribution =
    revenue -
    total('credit') -
    total('ads') -
    total('refund') +
    refunds('recharge')
  const available = (l: Snapshot['leads'][number]) =>
    l.state === 'approved' && !l.phone && !l.exclusive && l.unlocks < 3
  const areas = [
    profile.city,
    ...(profile.operating_locations || '').split(/[,;]+/),
  ]
    .filter((x) => x?.trim())
    .map((x) => x.trim().toLowerCase())
  const role = expert
    ? 'expert'
    : kind || (profile.signup_role === 'builder' ? 'builder' : 'owner')
  const leads = data.leads.filter((l) => !partner || l.partner === code)
  const qualified = leads.filter(
    (l) => Number(l.earned) > 0 && l.state !== 'refund_review',
  ).length
  const level =
    qualified >= 50
      ? 'Platinum'
      : qualified >= 20
        ? 'Gold'
        : qualified >= 5
          ? 'Silver'
          : 'Bronze'
  const target = qualified >= 20 ? 50 : qualified >= 5 ? 20 : 5
  const shown = admin
    ? leads.filter((l) => {
        const raw = data.rows.find((r) => r.id === l.id)?.body
        return (
          (filter === 'All' ||
            filter === l.tier ||
            (filter === 'Review' && l.review) ||
            (filter === 'Waiting' &&
              !l.review &&
              !l.unlocks &&
              (l.state === 'pending' || l.state === 'approved')) ||
            (filter === 'Partner' && l.partner)) &&
          [
            l.title,
            l.city,
            l.partner,
            l.id,
            raw?.name,
            raw?.phone,
            raw?.whatsapp,
            raw?.order,
          ]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase())
        )
      })
    : leads
  const accounts = (data.users || []).filter(
    (u) => !u.archived && u.accountState !== 'removed',
  )
  const pending = accounts.filter((u) => u.accountState === 'pending').length
  const removed = (data.users?.length || 0) - accounts.length
  const stats: [string, number | string][] = admin
    ? [
        ['Total Accounts', accounts.length],
        ['Active Leads', leads.length],
        [
          'Revenue / Pending Payouts',
          money(revenue) + ' / ' + money(pendingPay),
        ],
      ]
    : owner
      ? [
          ['Listings', items.length],
          ['Published', items.filter((p) => p.is_active).length],
          [
            'In review',
            items.filter((p) => p.media_review_status === 'pending').length,
          ],
        ]
      : partner
        ? [
            ['Wallet balance', money(data.reward)],
            ['Referrals', leads.length],
            ['Paid HOT Leads (₹99)', leads.filter((l) => l.paid).length],
          ]
        : expert
          ? [
              ['Wallet balance', money(data.balance)],
              ['Available leads', leads.filter(available).length],
              ['Unlocked Contacts', leads.filter((l) => l.phone).length],
            ]
          : [
              ['Saved listings', saved],
              [
                'Downloaded Dossiers',
                data.enquiries.filter((e) => e.downloaded).length,
              ],
              ['Agreements', orders.length],
            ]
  return (
    <Dashboard
      mode={mode}
      nav={nav}
      stats={stats}
      roles={data.roles}
      notices={
        partner
          ? data.rows.filter((r) => r.kind === 'tip').map((r) => r.body.title)
          : stats.map(([k, n]) => k + ' · ' + n)
      }
    >
      {(admin || expert) && (
        <div className={panel}>
          {expert && !data.verifiedDealer && (
            <p>
              Dealer verification is required before you can receive or unlock
              leads.
            </p>
          )}
          {admin && (
            <p>
              {
                leads.filter(
                  (l) =>
                    l.state === 'pending' ||
                    (l.state === 'approved' && !l.unlocks && !l.eligible),
                ).length
              }{' '}
              requests waiting for review or dealer coverage ·{' '}
              <Link href="/admin/experts" className="underline">
                Review dealers
              </Link>
            </p>
          )}
          <button
            className="text-sm underline"
            onClick={async () => {
              if (!('Notification' in window))
                return toast.error('Browser alerts are unavailable.')
              const permission = await Notification.requestPermission()
              set(
                permission === 'granted'
                  ? 'Alerts enabled while the dashboard is open.'
                  : 'Allow notifications in your browser settings.',
              )
            }}
          >
            Enable browser alerts
          </button>
        </div>
      )}
      {admin && tab === 'Ledger' && (
        <section className={panel}>
          <h2 className="font-bold">All-time financial summary</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Object.entries({
              'Gross service revenue': revenue,
              'Bank receipts recorded': total('bank'),
              'Unused dealer funds':
                total('recharge') - total('unlock') - refunds('recharge'),
              'Rewards outstanding': total('credit') - paidOut,
              'Partner payouts paid': paidOut,
              Refunds: total('refund'),
              'Ad spend': total('ads'),
              'Contribution before fees and taxes': contribution,
            }).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-50 p-3 text-sm">
                {label}
                <strong className="block text-lg">{money(value)}</strong>
              </div>
            ))}
          </div>
          <p className="text-xs">
            Bank receipts are recorded manually. Contribution deducts service
            refunds, earned rewards and advertising from gross service revenue.
            Recharges are deposits.
          </p>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              void run(String(f.get('type')), {
                amount: f.get('amount'),
                reference: f.get('reference'),
              })
            }}
          >
            <select aria-label="Entry" name="type">
              <option value="bank">Bank receipt</option>
              <option value="ads">Ad spend</option>
            </select>
            <input
              name="amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="Amount in INR"
              className="rounded-lg border p-2"
            />
            <input
              name="reference"
              required
              minLength={3}
              placeholder="UTR or invoice reference"
              className="rounded-lg border p-2"
            />
            <button className={button} disabled={busy}>
              Record entry
            </button>
          </form>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={async (e) => {
              e.preventDefault()
              const payment = new FormData(e.currentTarget).get('payment')
              try {
                const res = await fetch('/api/razorpay/webhook', {
                  method: 'POST',
                  body: JSON.stringify({ payment }),
                })
                if (!res.ok) throw Error()
                await refresh()
                set('Payment reconciled.')
              } catch {
                set('Unable to confirm capture. Check the order or payment ID.')
              }
            }}
          >
            <input
              className="rounded-lg border p-2"
              required
              name="payment"
              placeholder="Payment or order ID"
              pattern="(pay|order)_[a-zA-Z0-9]+"
            />
            <button className={button}>Reconcile payment</button>
          </form>
        </section>
      )}
      {admin && !nav.sub && (
        <nav className="flex flex-wrap gap-2">
          {(tab === 'Tools'
            ? [
                ['Banners', 'banners'],
                ['LinkedIn Posts', 'social'],
              ]
            : tab === 'People'
              ? [
                  ['Properties', 'properties'],
                  ['Dealers', 'experts'],
                  ['Partners', 'partners'],
                ]
              : []
          ).map(([name, href]) => (
            <Link key={href} className={button} href={'/admin/' + href}>
              {name}
            </Link>
          ))}
        </nav>
      )}
      {!partner && (!admin || nav.sub || tab === 'Overview') && children}
      {!nav.sub && (
        <>
          {' '}
          <section className="my-5 space-y-4 text-sm text-slate-800 [&_input]:min-w-0 [&_input]:rounded-xl [&_input]:border [&_input]:p-3 [&_select]:max-w-full [&_select]:rounded-xl [&_select]:border [&_select]:p-3 [&_summary]:cursor-pointer [&_summary]:font-bold">
            {tab === 'Profile' && mode !== 'customer' && (
              <div className={panel}>
                <h2 className="text-lg font-bold">{profile.full_name}</h2>
                <p>{profile.email}</p>
                <p>
                  {[
                    profile.business_name,
                    profile.operating_locations,
                    profile.rera_number,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <Link className="underline" href="/profile">
                  Edit contact details
                </Link>
              </div>
            )}

            {admin && tab === 'Overview' && (
              <>
                <section className={panel}>
                  <h2 className="font-bold text-lg">Needs attention</h2>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                    {['Review', 'Waiting'].map((key) => (
                      <button
                        key={key}
                        className="rounded-xl bg-amber-50 p-3 text-left"
                        onClick={() => {
                          search('')
                          setLeadFilter(key)
                          nav.select('Leads')
                        }}
                      >
                        <strong className="block text-xl">
                          {
                            leads.filter((l) =>
                              key === 'Review'
                                ? l.review
                                : !l.review &&
                                  !l.unlocks &&
                                  (l.state === 'pending' ||
                                    l.state === 'approved'),
                            ).length
                          }
                        </strong>
                        {key === 'Review'
                          ? 'Payment review'
                          : 'Awaiting dealer'}
                      </button>
                    ))}
                    <Link
                      href="/admin/experts"
                      className="rounded-xl bg-slate-100 p-3"
                    >
                      Review dealers →
                    </Link>
                    <button
                      onClick={() => nav.select('Ledger')}
                      className="rounded-xl bg-slate-100 p-3 text-left"
                    >
                      <strong className="block">{money(pendingPay)}</strong>
                      Pending payouts →
                    </button>
                  </div>
                </section>
                <DiscoveryReport />
              </>
            )}
            {admin && tab === 'Overview' && (
              <div className="grid gap-4 md:grid-cols-2">
                {['dossier', 'unlock', 'boost', 'agreement'].map((key, i) => (
                  <article className={panel} key={key}>
                    <h2>
                      {
                        [
                          '₹99 Dossiers',
                          'Wallet unlocks',
                          '₹299 Boosts',
                          '₹799 Rent Agreements',
                        ][i]
                      }
                    </h2>
                    <strong className="text-2xl">{money(total(key))}</strong>
                  </article>
                ))}
                <p>
                  {['HOT', 'WARM', 'COLD']
                    .map(
                      (t) => t + ' ' + leads.filter((l) => l.tier === t).length,
                    )
                    .join(' · ')}
                </p>
              </div>
            )}
            {mode === 'customer' &&
              tab === 'Enquiries' &&
              (data.enquiries.length ? (
                data.enquiries.map((e) => (
                  <article className={panel} key={e.id}>
                    <strong>{e.title || 'Property requirement'}</strong>
                    <p>{e.paid ? 'Priority callback' : 'Request received'}</p>
                    {e.paid && (
                      <a className={button} href={'/brochure/' + e.id}>
                        Download dossier PDF
                      </a>
                    )}
                    {e.paid && e.official && (
                      <a
                        className={button}
                        href={'/brochure/' + e.id + '?file=official'}
                      >
                        Download official PDF
                      </a>
                    )}
                  </article>
                ))
              ) : (
                <p>No enquiries yet.</p>
              ))}
            {(expert || owner) && tab === 'Profile' && (
              <div className={panel} key={profile.full_name}>
                {form(
                  'Save profile',
                  <>
                    {owner && (
                      <select
                        aria-label="Account type"
                        value={role}
                        onChange={(e) => choose(e.target.value)}
                      >
                        <option value="owner">Individual Owner</option>
                        <option value="builder">Builder</option>
                      </select>
                    )}
                    {role !== 'owner' && (
                      <>
                        <input
                          required
                          name="business"
                          defaultValue={profile.business_name}
                          placeholder={expert ? 'Agency name' : 'Company name'}
                        />
                        <input
                          required={!expert}
                          name="rera"
                          defaultValue={profile.rera_number}
                          placeholder="RERA ID"
                        />
                      </>
                    )}
                    {expert && (
                      <>
                        <input
                          required
                          name="city"
                          defaultValue={profile.city}
                          placeholder="City"
                        />
                        <input
                          required
                          name="locations"
                          defaultValue={profile.operating_locations}
                          placeholder="Areas or pin codes"
                        />
                      </>
                    )}
                  </>,
                  { kind: role },
                  'profile',
                )}
              </div>
            )}
            {partner && tab === 'Share' && (
              <button className={button} onClick={() => show(!adding)}>
                {adding ? 'Cancel' : 'Submit Owner Property'}
              </button>
            )}

            {((owner && tab === 'Add property') ||
              (partner && tab === 'Share' && adding)) && (
              <div className={panel}>
                <h2 className="text-xl font-bold">List a property for free</h2>
                <p>
                  Upload two to four photos. Minimum sale price ₹1.5 Cr. Minimum
                  monthly rent ₹25,000.
                </p>
                {sheet.field}
                <PhotoUpload photos={photos} setPhotos={upload} maxFiles={4} />
                {form(
                  'Submit for approval',
                  <>
                    <select
                      key={profile.signup_role}
                      defaultValue={
                        profile.signup_role === 'builder' ? 'builder' : 'owner'
                      }
                      name="role"
                      aria-label="Listing as"
                    >
                      <option value="owner">Property Owner</option>
                      <option value="builder">Builder</option>
                    </select>
                    <select name="intent" aria-label="Transaction">
                      <option value="sale">Sale</option>
                      <option value="rent">Rent</option>
                    </select>
                    <select name="category" aria-label="Property type">
                      <option value="flat">Residential</option>
                      <option value="commercial">Commercial</option>
                    </select>
                    {['Title', 'City', 'Locality', 'RERA'].map((k) => (
                      <input
                        key={k}
                        name={k}
                        required={k !== 'RERA'}
                        placeholder={k}
                        aria-label={k}
                      />
                    ))}
                    <input
                      type="number"
                      required
                      min="25000"
                      name="price"
                      placeholder="Sale price or monthly rent ₹"
                    />
                  </>,
                  {},
                  'submit',
                )}
                <dialog
                  className="m-auto max-w-sm space-y-4 rounded-2xl p-6 backdrop:bg-black/50"
                  ref={dialog}
                >
                  <h2 className="text-xl font-bold">Submitted for review</h2>
                  <p>
                    Optional urgent placement for seven days. Your boost starts
                    once your listing is approved.
                  </p>
                  {boost && (
                    <Checkout
                      product="boost"
                      id={boost}
                      label="7-Day URGENT Boost @ ₹299"
                    />
                  )}
                  <button onClick={() => dialog.current?.close()}>
                    Skip for now
                  </button>
                </dialog>
              </div>
            )}
            {partner && tab === 'Share' && (
              <>
                <div className={panel}>
                  <section className="space-y-3 rounded-xl bg-slate-900 p-4 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-lg font-bold">My business</h2>
                      <strong className="rounded-full bg-amber-200 px-3 py-1 text-slate-900">
                        {level} Partner
                      </strong>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {Object.entries({
                        Enquiries: leads.length,
                        'Paid dossiers': orders.filter(
                          (r) =>
                            r.kind === 'credit' && r.body.source === 'dossier',
                        ).length,
                        'Dealer unlocks': orders.filter(
                          (r) =>
                            r.kind === 'credit' && r.body.source === 'unlock',
                        ).length,
                        'Rewards credited': money(total('credit')),
                      }).map(([label, n]) => (
                        <div key={label}>
                          <strong className="block text-xl">{n}</strong>
                          {label}
                        </div>
                      ))}
                    </div>
                    <progress
                      className="w-full accent-amber-400"
                      max={target}
                      value={Math.min(target, qualified)}
                    />
                    <p className="text-xs">
                      {qualified} rewarded enquiries ·{' '}
                      {qualified >= 50
                        ? 'Highest level reached'
                        : target -
                          qualified +
                          ' more to reach ' +
                          (target === 5
                            ? 'Silver'
                            : target === 20
                              ? 'Gold'
                              : 'Platinum')}
                      . Levels recognise progress and do not change payouts.
                    </p>
                  </section>
                  <p className="rounded-xl bg-emerald-50 p-3 text-emerald-950">
                    <strong>
                      Earn ₹70 of each ₹99 referred dossier payment
                    </strong>{' '}
                    plus 30% of each dealer unlock fee. A ₹399 unlock earns
                    ₹119.70. Sharing alone does not earn a reward.
                  </p>
                  <h2 className="text-lg font-bold">My storefront</h2>
                  <ul className="flex flex-wrap gap-3 text-xs font-medium text-slate-600">
                    <li>✓ Partner ID created</li>
                    <li>
                      {data.progress?.visits
                        ? '✓ First tracked visit'
                        : 'Share your catalogue'}
                    </li>
                    <li>
                      {leads.length
                        ? '✓ First enquiry'
                        : 'Get your first enquiry'}
                    </li>
                  </ul>
                  <div className="flex items-center gap-5">
                    <QRCode
                      title="Scan to open my catalogue"
                      value={url}
                      size={92}
                    />
                    <div className="text-sm">
                      <strong>
                        This month · {data.progress?.buyers || 0} distinct paid
                        buyers
                      </strong>
                      <p>
                        {money(data.progress?.revenue || 0)} referral revenue ·{' '}
                        {data.progress?.visits || 0} tracked links opened (all
                        time)
                      </p>
                      <progress
                        aria-label="Monthly bonus"
                        className="w-full accent-emerald-600"
                        max={1}
                        value={Math.min(
                          1,
                          (data.progress?.buyers || 0) / 5,
                          data.progress?.legacy
                            ? 1
                            : (data.progress?.revenue || 0) / 2500,
                        )}
                      />
                      <p>
                        {data.progress?.legacy
                          ? '₹500 bonus after five paid referrals.'
                          : '₹500 bonus after five distinct paid buyers and ₹2,500 in dossier and dealer unlock revenue.'}
                      </p>
                    </div>
                  </div>
                  <a
                    href="#share-properties"
                    className={button + ' !bg-emerald-700'}
                  >
                    Share a Property →
                  </a>
                  <Link href={url} className="block break-all underline">
                    {url}
                  </Link>
                  <div className="flex flex-wrap gap-2">
                    <a
                      className={button + ' !bg-emerald-700'}
                      href={'https://wa.me/?text=' + encodeURIComponent(url)}
                    >
                      Share catalogue
                    </a>
                    <button
                      className={button}
                      onClick={() =>
                        navigator.share
                          ? navigator.share({ url }).catch(() => {})
                          : navigator.clipboard
                              .writeText(url)
                              .then(() => set('Copied'))
                      }
                    >
                      Share or copy link
                    </button>
                  </div>
                </div>
              </>
            )}
            {partner && tab === 'Learning' && (
              <>
                <section className={panel}>
                  <h2 className="text-lg font-bold">Learning &amp; Tips</h2>
                  <h3 className="font-bold">
                    Build Your Own Real Estate Income Without a RERA
                    Certificate?
                  </h3>
                  <p>
                    Start with referrals. Check local registration requirements
                    before promoting a project or acting as an agent. Leave
                    negotiations, site commitments and payments to authorised
                    professionals.
                  </p>
                  <ol className="list-decimal space-y-2 pl-5">
                    <li>
                      Choose one relevant listing each day. Check the price,
                      RERA number and photo label. Disclose that you may earn a
                      referral reward.
                    </li>
                    <li>
                      Save the photo and post a short WhatsApp Status with the
                      tracked link. Follow up only when invited.
                    </li>
                    <li>
                      Show the location and one feature in an Instagram Reel or
                      YouTube Short. Put your storefront in your bio and point
                      viewers there.
                    </li>
                    <li>
                      Join local Facebook Groups, read posting rules and answer
                      relevant requests with your tracked listing.
                    </li>
                    <li>
                      On LinkedIn, share factual comparisons for high-net-worth
                      buyers. Ask permission before sending details privately.
                    </li>
                    <li>
                      Check Leads for progress. Earn ₹70 per paid dossier, 30%
                      of each dealer unlock. Track your monthly bonus under
                      Share.
                    </li>
                  </ol>
                  {data.rows
                    .filter((r) => r.kind === 'tip')
                    .map((r) => (
                      <Tip key={r.id} row={r} />
                    ))}
                </section>
              </>
            )}
            {(expert || partner) && tab === 'Wallet' && (
              <div className={panel}>
                <h2 className="text-lg font-bold">
                  Wallet · {money(partner ? data.reward : data.balance)}
                </h2>
                {partner ? (
                  data.reward < 500 ? (
                    <button disabled className={button}>
                      Withdraw funds · ₹500 minimum
                    </button>
                  ) : (
                    form(
                      'Request withdrawal',
                      <input
                        type="number"
                        required
                        name="amount"
                        min="500"
                        placeholder="₹500 minimum"
                      />,
                      {},
                      'withdraw',
                    )
                  )
                ) : (
                  <>
                    <select
                      value={amount}
                      aria-label="Recharge amount"
                      onChange={(e) => change(+e.target.value)}
                    >
                      {[1000, 2500, 5000].map((n) => (
                        <option key={n} value={n}>
                          {money(n)}
                        </option>
                      ))}
                    </select>
                    <Checkout
                      label={'Top up ' + money(amount)}
                      product="recharge"
                      amount={amount}
                      onPaid={refresh}
                    />
                  </>
                )}
              </div>
            )}

            {partner && children}
            {admin && tab === 'People' && (
              <>
                <section className={panel}>
                  <h2 className="text-lg font-bold">
                    Users &amp; KYC · {accounts.length}
                  </h2>
                  <p>
                    {accounts.length - pending} with a role · {pending} pending
                    onboarding ·{' '}
                    <Link href="/admin/experts" className="underline">
                      {removed} deleted dealer accounts excluded
                    </Link>
                  </p>
                  {data.users
                    ?.filter((u) => u.archived)
                    .map((u) => (
                      <p key={u.id}>
                        {u.name}{' '}
                        {action('Restore account', {
                          action: 'block',
                          blocked: false,
                          id: u.id,
                        })}
                      </p>
                    ))}
                  <input
                    className="w-full"
                    aria-label="Search accounts"
                    placeholder="Search name, role or partner ID"
                    value={people}
                    onChange={(e) => findPerson(e.target.value)}
                  />
                  {accounts
                    .filter((u) =>
                      [
                        u.name,
                        u.role === 'expert' ? 'Property Dealer' : u.role,
                        u.partner,
                      ]
                        .join(' ')
                        .toLowerCase()
                        .includes(people.trim().toLowerCase()),
                    )
                    .map((u) => (
                      <article key={u.id} className={panel}>
                        <strong>
                          {u.name} ·{' '}
                          {u.accountState === 'pending'
                            ? 'Pending onboarding'
                            : u.role === 'expert'
                              ? 'Property Dealer'
                              : u.role}{' '}
                          {u.partner}
                        </strong>
                        <p>{u.kyc}</p>
                        <div className="flex flex-wrap gap-2">
                          {action(u.blocked ? 'Unblock' : 'Block account', {
                            action: 'block',
                            id: u.id,
                            blocked: !u.blocked,
                          })}
                          <button
                            className={button}
                            onClick={() =>
                              confirm(
                                'Archive this account and block access? Financial records will be retained.',
                              ) && run('admin', { action: 'delete', id: u.id })
                            }
                          >
                            Delete account
                          </button>
                          {u.role === 'expert' && u.kyc !== 'verified' && (
                            <Link className="underline" href="/admin/experts">
                              Review dealer
                            </Link>
                          )}
                          {u.role !== 'expert' &&
                            u.kyc !== 'verified' &&
                            action('Verify profile', {
                              action: 'verify',
                              id: u.id,
                            })}
                        </div>
                        {u.partner &&
                          form('Credit confirmed reward', cash, {
                            action: 'credit',
                            id: u.id,
                          })}
                      </article>
                    ))}
                </section>
              </>
            )}
            {admin && tab === 'Tools' && (
              <>
                {' '}
                <section className={panel}>
                  <h2 className="text-lg font-bold">
                    Lead prices &amp; partner updates
                  </h2>
                  {form(
                    'Set price',
                    <>
                      <select name="category">
                        {['Rent', 'Sale', 'Luxury'].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                      <select name="tier">
                        <option>HOT</option>
                        <option>WARM</option>
                        <option>COLD</option>
                      </select>
                      {cash}
                    </>,
                    { action: 'rate' },
                  )}
                  <p>
                    {Object.entries(data.rates || {})
                      .map(([k, v]) => k + ' ' + money(v))
                      .join(' · ')}
                  </p>
                  {form(
                    'Publish tip',
                    <>
                      <input required name="title" placeholder="Learning tip" />
                      <input
                        type="url"
                        name="video"
                        placeholder="Optional YouTube URL"
                      />
                    </>,
                    { action: 'tip' },
                  )}
                  {form(
                    'Notify All Partners',
                    <input
                      required
                      name="title"
                      placeholder="Portal announcement"
                    />,
                    { action: 'notify' },
                  )}
                </section>
              </>
            )}
            {admin && tab === 'Tools' && (
              <section className={panel}>
                <h2>Training videos and announcements</h2>
                {data.rows
                  .filter((r) => r.kind === 'tip')
                  .map((r) => (
                    <div key={r.id}>
                      {form(
                        'Update lesson',
                        <>
                          <input
                            required
                            name="title"
                            defaultValue={r.body.title}
                          />
                          <input
                            type="url"
                            name="video"
                            defaultValue={r.body.video}
                          />
                        </>,
                        { action: 'editTip', id: r.id },
                      )}
                    </div>
                  ))}
              </section>
            )}
            {((admin && tab === 'People') ||
              (owner && tab === 'Listings') ||
              (expert && tab === 'Catalog')) && (
              <section className={panel}>
                <h2 className="text-lg font-bold">
                  {admin
                    ? 'Property approvals'
                    : expert
                      ? 'Owner & Builder listings · My Catalog'
                      : 'My submissions'}
                </h2>
                {!items.length && <p>No listings yet.</p>}
                {items
                  .filter(
                    (p) =>
                      !admin ||
                      (!p.is_active && p.media_review_status === 'pending'),
                  )
                  .map((p) => (
                    <article key={p.id} className={panel}>
                      {owner && <p>{data.counts?.[p.id] || 0} enquiries</p>}
                      {expert &&
                        areas.some((x) =>
                          [p.city, p.locality, p.title]
                            .join(' ')
                            .toLowerCase()
                            .includes(x),
                        ) && (
                          <p className="font-semibold text-amber-800">
                            Recommended For Your Area
                          </p>
                        )}
                      <b>
                        {p.title} · {p.city}
                      </b>
                      <p>
                        {p.listing_type} ·{' '}
                        {p.is_active ? 'Published' : p.media_review_status}
                      </p>
                      {admin && (
                        <>
                          <Link href={'/list-property/' + p.id + '/edit'}>
                            Review listing ·{' '}
                          </Link>
                          {action('Approve property', {
                            action: 'publish',
                            id: p.id,
                          })}
                        </>
                      )}
                      {expert && (
                        <>
                          <Link href={'/property/' + p.id}>
                            View property ·{' '}
                          </Link>
                          {data.rows.some(
                            (r) =>
                              r.kind === 'catalog' && r.body.property === p.id,
                          )
                            ? 'In My Catalog'
                            : action(
                                'Add to My Catalog',
                                { id: p.id },
                                'catalog',
                              )}
                        </>
                      )}
                    </article>
                  ))}
              </section>
            )}
            {(partner || admin || expert) && tab === 'Leads' && (
              <section className={panel}>
                <h2 className="text-lg font-bold">
                  {partner ? 'Referral progress' : 'Buyer Requirement Board'}
                </h2>
                {admin && (
                  <div className="flex gap-2 flex-wrap">
                    <input
                      aria-label="Search leads"
                      placeholder="Buyer, phone, property or ID"
                      className="flex-1"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                    <select
                      aria-label="Filter leads"
                      value={filter}
                      onChange={(e) => setLeadFilter(e.target.value)}
                    >
                      {[
                        'All',
                        'Waiting',
                        'Review',
                        'Partner',
                        'HOT',
                        'WARM',
                        'COLD',
                      ].map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => {
                        search('')
                        setLeadFilter('All')
                      }}
                    >
                      Reset
                    </button>
                    <p className="w-full">
                      {shown.length} of {leads.length} leads
                    </p>
                  </div>
                )}
                {!shown.length && <p>No matching leads.</p>}
                {shown.map((l) => {
                  const raw = data.rows.find((r) => r.id === l.id)?.body
                  const priceBase =
                    data.rates?.[l.category + l.tier] ??
                    (l.category === 'Rent'
                      ? 199
                      : l.category === 'Luxury'
                        ? 699
                        : 399)
                  const price = priceBase * (l.tier === 'COLD' ? 0.5 : 1),
                    solo = Math.round(price * 220) / 100
                  const stage = l.credited ? 3 : l.paid || l.unlocks ? 2 : 1
                  return (
                    <article key={l.id} className={panel}>
                      <strong>
                        {l.title} · {l.city}
                      </strong>
                      <p>
                        Buyer #{l.id.slice(-4)} · {l.category} {l.budget}{' '}
                        {!partner && l.tier}
                      </p>
                      {admin && (
                        <p>
                          {l.review
                            ? 'Payment review required · ' +
                              (data.rows.find((r) => r.id === l.id)?.body
                                .order || 'No order on file')
                            : l.state === 'pending'
                              ? 'Waiting for approval or coverage'
                              : l.state === 'approved' && !l.unlocks
                                ? 'Eligible dealers now · ' + l.eligible
                                : l.state}
                        </p>
                      )}
                      {partner && (
                        <p>Rewards credited · {money(l.earned || 0)}</p>
                      )}
                      {partner ? (
                        <ol className="grid grid-cols-4 text-xs">
                          {steps.map((s, i) => (
                            <li
                              className={
                                'border-t-4 p-2 ' +
                                (i <= stage
                                  ? 'border-emerald-600 text-emerald-800'
                                  : 'border-slate-200')
                              }
                              key={s}
                            >
                              {s}
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p>
                          {[l.timeline, l.funding, l.purpose]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      {admin && (
                        <>
                          <p>
                            {raw?.name} · Call {raw?.phone} · WhatsApp{' '}
                            {raw?.whatsapp || raw?.phone} · {raw?.timeline} ·{' '}
                            {raw?.funding} · {raw?.partner || 'Direct'} ·{' '}
                            {l.state}
                          </p>
                          {l.state === 'pending' && !l.review
                            ? action('Approve requirement', {
                                action: 'approve',
                                id: l.id,
                              })
                            : null}
                        </>
                      )}
                      {expert &&
                        (l.phone ? (
                          <div className="flex flex-wrap gap-2">
                            <a className={button} href={'tel:+91' + l.phone}>
                              Call Buyer
                            </a>
                            <a
                              className={button + ' !bg-emerald-700'}
                              href={
                                'https://wa.me/91' +
                                (l.whatsapp || l.phone) +
                                '?text=' +
                                encodeURIComponent(
                                  'Hello, I am following up on your Orenzaa enquiry for ' +
                                    l.title +
                                    '. Is this a good time to talk?',
                                )
                              }
                            >
                              WhatsApp Intro
                            </a>
                          </div>
                        ) : !available(l) ? (
                          'Unavailable'
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {!l.paid &&
                              action(
                                'Unlock Shared Lead · ' +
                                  money(price) +
                                  ' · ' +
                                  (3 - l.unlocks) +
                                  ' left',
                                { id: l.id, price },
                                'unlock',
                              )}
                            {!l.unlocks &&
                              action(
                                'Buy Exclusive Lead · ' + money(solo),
                                { id: l.id, price: solo, exclusive: true },
                                'unlock',
                              )}
                          </div>
                        ))}
                    </article>
                  )
                })}
              </section>
            )}
            {tab ===
              (admin
                ? 'Ledger'
                : owner
                  ? 'Payments'
                  : mode === 'customer'
                    ? 'Orders'
                    : 'Wallet') && (
              <section className={panel}>
                <h2 className="text-lg font-bold">
                  {admin
                    ? 'Master ledger'
                    : mode === 'customer'
                      ? 'Rent Agreement orders'
                      : 'Wallet history'}{' '}
                  · {orders.length}
                </h2>
                {orders.map((r) => (
                  <article className="break-words border-t py-3" key={r.id}>
                    {new Date(r.created).toLocaleDateString('en-IN')} ·{' '}
                    {r.body.product || r.body.source || r.kind} ·{' '}
                    {money(r.amount)}{' '}
                    {admin &&
                      r.kind === 'payment' &&
                      r.body.product === 'dossier' &&
                      ' · Platform ' +
                        money(Number(r.body.platform)) +
                        ' · Partner ' +
                        money(r.amount - Number(r.body.platform))}{' '}
                    · {r.state} {r.body.payment} {r.body.reference}
                    {admin && (
                      <>
                        <p>
                          {data.users?.find((u) => u.id === r.uid)?.name} ·{' '}
                          {r.uid}
                        </p>
                        {r.state !== 'completed' &&
                          (r.kind === 'withdraw' ||
                            r.body.product === 'agreement') &&
                          form(
                            'Mark completed',
                            <input
                              name="reference"
                              required
                              placeholder="UTR or delivery reference"
                            />,
                            { action: 'complete', id: r.id },
                          )}
                      </>
                    )}
                  </article>
                ))}
              </section>
            )}
          </section>
        </>
      )}
    </Dashboard>
  )
}
