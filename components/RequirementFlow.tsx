'use client'
import { useState, useRef } from 'react'
import { captureAttribution } from '@/lib/referral-client'
import { Checkout } from './Market'

const buy = [
  ['Purchase timeline', 'Within 15 Days', '15–30 Days', 'Just Exploring'],
  [
    'Funding',
    'Self-Funded / Ready Capital',
    'Home Loan Pre-Approved',
    'Need Home Loan Assistance',
  ],
  ['Purpose', 'Self-Use', 'Investment', 'Commercial Setup'],
]
const rent = [
  ['Shift date', 'Within 7 Days', 'Within 30 Days'],
  ['Profile', 'Family', 'Corporate Office', 'Retail Shop / Clinic'],
  ['Budget of ₹25,000+ per month', 'Yes, Ready', 'Flexible'],
]
const field = 'block w-full rounded-xl border border-slate-200 bg-white p-3'
const primary = field + ' !bg-slate-900 font-semibold text-white'
type RequestInfo = { id: string; category: string; ready?: boolean }
export default function RequirementFlow({
  propertyId,
  propertyTitle,
}: {
  userId: string | null
  propertyId?: string
  propertyTitle?: string
  onSuccess?: () => void
}) {
  const [lead, save] = useState<RequestInfo>(),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  const [step, setStep] = useState(1)
  const root = useRef<HTMLElement>(null)
  function navigate(next: number) {
    fail('')
    setStep(next)
    requestAnimationFrame(() => {
      root.current?.focus()
      root.current?.closest('dialog')?.scrollTo(0, 0)
    })
  }
  const [same, setSame] = useState(true)
  const [status, setStatus] = useState('')
  const current = useRef<RequestInfo | undefined>(undefined)
  const queue = useRef(Promise.resolve())
  const revision = useRef(0)
  const previous = useRef('')
  const go = () =>
    location.assign(
      '/thank-you?lead=' + lead?.id + (propertyId ? '&id=' + propertyId : ''),
    )
  function persist(
    action: string,
    details: Record<string, unknown>,
    advance = false,
  ) {
    const version = ++revision.current
    if (advance) wait(true)
    fail('')
    setStatus('Saving…')
    const fingerprint = JSON.stringify([action, details])
    queue.current = queue.current.then(async () => {
      try {
        if (previous.current !== fingerprint) {
          const op =
            action === 'contact' && !current.current ? 'capture' : action
          if (op === 'capture') await captureAttribution()
          const response = await fetch('/api/market', {
            method: 'POST',
            keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...details,
              id: current.current?.id || propertyId,
              action: op,
            }),
          })
          const result = await response.json()
          if (!result.ok) throw Error(result.error || 'Please try again.')
          if (action === 'skip') {
            go()
            return
          }
          current.current = { ...current.current, ...result.data }
          previous.current = fingerprint
          save(current.current)
        }
        if (version === revision.current) {
          setStatus('Saved')
          if (advance) navigate(step + 1)
        }
      } catch (e) {
        if (version === revision.current) {
          setStatus('')
          fail('Could not save. ' + (e as Error).message)
        }
      } finally {
        if (advance) wait(false)
      }
    })
  }
  function collect(form: HTMLFormElement, advance = false) {
    if (busy) return
    const data = Object.fromEntries(new FormData(form))
    if (step === 1) {
      if (
        !form.matches(':valid') ||
        !data.consent ||
        String(data.name).trim().length < 2
      ) {
        setStatus('')
        return
      }
      persist(
        'contact',
        { ...data, consent: true, mobile: data.mobile || data.whatsapp },
        advance,
      )
    } else {
      const complete = !!(data.timeline && data.funding && data.purpose)
      persist(complete ? 'answers' : 'progress', data, advance)
    }
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    collect(e.currentTarget, true)
  }
  return (
    <section
      ref={root}
      tabIndex={-1}
      className="space-y-4 text-slate-900 outline-none"
    >
      <strong>{propertyTitle}</strong>
      <div className="flex items-center gap-3 text-sm">
        {step > 1 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => navigate(step - 1)}
            className="min-h-11 shrink-0 rounded-xl border border-slate-300 px-4 font-semibold hover:bg-slate-50"
          >
            ← Back
          </button>
        )}
        <progress
          className="min-w-0 flex-1 accent-amber-500"
          max={4}
          value={step}
        />
        Step {step} of 4
      </div>
      {step < 3 && status && (
        <p role="status" className="text-xs font-medium text-emerald-700">
          {status}
        </p>
      )}
      <form
        hidden={step !== 1}
        key="contact"
        className="space-y-3"
        onChange={(e) => collect(e.currentTarget)}
        onSubmit={submit}
      >
        <label className="block">
          Full Name
          <input
            className={field}
            name="name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
          />
        </label>
        <label className="block">
          WhatsApp Mobile Number
          <input
            className={field}
            name="whatsapp"
            type="tel"
            autoComplete="tel-national"
            required
            pattern="[6-9][0-9]{9}"
            placeholder="10-digit WhatsApp number"
          />
        </label>
        <label className="flex min-h-11 items-center gap-2 font-medium">
          <input
            type="checkbox"
            className="size-5 accent-amber-600"
            checked={same}
            onChange={(e) => {
              setSame(e.target.checked)
              const form = e.target.form!
              const checked = e.target.checked
              const input = form.elements.namedItem(
                'mobile',
              ) as HTMLInputElement
              input.disabled = checked
            }}
          />
          Call number is the same as WhatsApp
        </label>
        <label hidden={same}>
          Call Number
          <input
            className={field}
            name="mobile"
            type="tel"
            autoComplete="off"
            disabled={same}
            required
            pattern="[6-9][0-9]{9}"
            placeholder="10-digit call number"
          />
        </label>
        {!propertyId && (
          <>
            <select
              name="category"
              aria-label="Requirement type"
              className={field}
            >
              <option value="Sale">Buy · ₹1.5–3 Cr</option>
              <option value="Luxury">Buy · ₹3 Cr+</option>
              <option>Rent</option>
            </select>
            <input
              required
              name="city"
              aria-label="City"
              maxLength={60}
              placeholder="Preferred city"
              className={field}
            />
          </>
        )}
        <label className="block text-sm">
          <input required name="consent" type="checkbox" /> Save my contact
          details and answers as I go, even if I leave. I agree to calls or
          WhatsApp from Orenzaa and up to three dealers who pay for access.
          Priority requests go to one verified dealer.
        </label>
        <button disabled={busy} className={primary}>
          {busy ? 'Saving…' : 'Save & Continue'}
        </button>
      </form>
      <form
        hidden={step !== 2}
        key="questions"
        className="space-y-5"
        onChange={(e) => collect(e.currentTarget)}
        onSubmit={submit}
      >
        {(lead?.category === 'Rent' ? rent : buy).map(
          ([title, ...choices], i) => (
            <fieldset key={title}>
              <legend className="mb-2 font-bold">{title}</legend>
              <div className="flex flex-wrap gap-2">
                {choices.map((c) => (
                  <label
                    key={c}
                    className="flex min-h-11 flex-auto cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm has-checked:border-amber-500 has-checked:bg-amber-50"
                  >
                    <input
                      type="radio"
                      className="accent-amber-600"
                      required
                      name={['timeline', 'funding', 'purpose'][i]}
                      value={c}
                    />
                    {c}
                  </label>
                ))}
              </div>
            </fieldset>
          ),
        )}
        <button disabled={busy} className={primary}>
          Continue
        </button>
      </form>
      {step === 3 && lead && (
        <div className="space-y-3 text-sm text-slate-700">
          <h3 className="text-xl font-bold text-slate-950">
            Choose your callback
          </h3>
          {lead.ready ? (
            <>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <h4 className="mb-2 text-base font-bold text-slate-900">
                  Priority verification · ₹99
                </h4>
                <ul className="space-y-1">
                  <li>
                    ✓ Instant PDF with estimated costs and listing details
                  </li>
                  <li>✓ Priority callback from one verified dealer</li>
                </ul>
                <p className="mt-3 text-sm font-medium leading-5 text-slate-900">
                  The optional ₹99 fee helps reduce unwanted calls for you and
                  spam enquiries for dealers.
                </p>
                <p className="my-2 text-xs leading-5">
                  The fee is non-refundable. Official price sheet included when
                  supplied. Estimates are not a legal title check.
                </p>
                <Checkout
                  product="dossier"
                  id={lead.id}
                  label="Pay ₹99 & Unlock Instant Dossier →"
                  onPaid={go}
                />
              </div>
            </>
          ) : (
            <p>
              Choose a priced property listing for a priority dossier. You can
              still request a free callback.
            </p>
          )}
          <button
            type="button"
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-2 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            disabled={busy}
            onClick={() => persist('skip', {}, true)}
          >
            {busy
              ? 'Saving…'
              : lead.ready
                ? 'Skip ₹99 & Request Free Callback →'
                : 'Request Free Callback →'}
          </button>
          <p className="text-center text-xs text-slate-500">
            Protected Like Family · No pressure to pay
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  )
}
