'use client'
import { usePriceSheet } from '@/components/PriceSheet'
import Dashboard, { useDashboard, type Mode } from './Dashboard'
import toast from 'react-hot-toast'
import { useCallback, useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { captureAttribution } from '@/lib/referral-client'
import PhotoUpload from './PhotoUpload'
import Link from 'next/link'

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
  const sheet = usePriceSheet()
  const nav = useDashboard(mode),
    tab = nav.current
  const [profile, identify] = useState<Record<string, string>>({})
  useEffect(() => {
    const q = new URLSearchParams(location.search).get('tab')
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
      if (!document.hidden) void refresh()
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
  }, [refresh, admin])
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
      ['credit', 'payment', 'withdraw', 'unlock'].includes(r.kind) &&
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
      {admin && (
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
                  <h2 className="text-lg font-bold">My storefront</h2>
                  <a href="#share-properties" className={button+" !bg-emerald-700"}>Share a Property →</a>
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
                      Check Leads for progress. Earn ₹15 per paid dossier, 30%
                      of each dealer unlock and ₹500 at five paid referrals in
                      one calendar month.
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
                  {accounts.map((u) => (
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
                        {u.kyc !== 'verified' &&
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
                {!leads.length && <p>No leads to show yet.</p>}
                {leads.map((l) => {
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
                          {l.state === 'pending'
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
                      r.body.product === 'dossier' &&
                      ' · Platform ' + money(Number(r.body.platform))}{' '}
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
