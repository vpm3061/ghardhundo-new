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
    requestAnimationFrame(() => root.current?.focus())
  }
  const go = () =>
    location.assign(
      '/thank-you?lead=' + lead?.id + (propertyId ? '&id=' + propertyId : ''),
    )
  async function send(action: string, details: object = {}) {
    if (busy) return
    wait(true)
    fail('')
    try {
      if (action === 'capture') await captureAttribution()
      const response = await fetch('/api/market', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...details,
          id: lead?.id || propertyId,
          action,
        }),
      })
      const result = await response.json()
      if (!result.ok) throw Error(result.error)
      if (action === 'skip') {
        go()
        return
      }
      save({ ...lead, ...result.data })
      navigate(step + 1)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void send(step === 1 ? (lead ? 'contact' : 'capture') : 'answers', {
      ...Object.fromEntries(new FormData(e.currentTarget)),
      consent: true,
    })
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
      <form
        hidden={step !== 1}
        key="contact"
        className="space-y-3"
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
            name="mobile"
            type="tel"
            autoComplete="tel-national"
            required
            pattern="[6-9][0-9]{9}"
            placeholder="10-digit WhatsApp number"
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
          <input required type="checkbox" /> Save my request now, even if I
          leave. I agree to calls or WhatsApp from Orenzaa and up to three
          dealers who pay for access. Priority requests go to one verified
          dealer.
        </label>
        <button disabled={busy} className={primary}>
          {busy ? 'Saving…' : 'Save & Continue'}
        </button>
      </form>
      <form
        hidden={step !== 2}
        key="questions"
        className="space-y-5"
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
        <div className="space-y-4 text-sm leading-6">
          <h3 className="text-xl font-bold">Priority Verification · ₹99</h3>
          <p>
            🛡️ Protected Like Family: Buying or leasing property is a lifetime
            decision. Just like an elder guides a child, Orenzaa walks beside
            you at every step—from RERA verification to final keys—with zero
            pressure.
          </p>
          {lead?.ready ? (
            <>
              <p>
                To protect you from spam broker calls and connect you with 1
                verified senior property specialist, we charge a nominal ₹99
                Priority Verification Fee.
              </p>
              <ul>
                <li>
                  ✓ Instant printable priority dossier and estimated costs
                </li>
                <li>✓ Listing details and RERA ID when provided</li>
                <li>✓ Zero-Spam 1 Verified Dealer Call</li>
              </ul>
              <p>
                Optional, non-refundable fee. Costs are estimates from the
                listing. The official PDF is included only when supplied. This
                is not a legal title check.
              </p>
              <Checkout
                product="dossier"
                id={lead.id}
                label="Pay ₹99 & Unlock Instant Dossier →"
                onPaid={go}
              />
            </>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                disabled
                className={primary + ' opacity-60'}
              >
                Pay ₹99 · Dossier Coming Soon
              </button>
              <p>
                A priced property listing is required for a dossier. You can still request
                a free callback.
              </p>
            </div>
          )}
          <button
            type="button"
            className="min-h-11 w-full underline"
            disabled={busy}
            onClick={() => send('skip')}
          >
            Skip ₹99 &amp; Request Normal Callback →
          </button>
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
