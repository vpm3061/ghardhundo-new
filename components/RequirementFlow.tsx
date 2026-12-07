'use client'
import { useEffect, useRef, useState } from 'react'
import { PURPOSES, TIMELINES, FUNDING, REQUIREMENT_BUDGETS, visitSlots } from '@/lib/requirements'
import type { VipPass } from '@/lib/trust'

export default function RequirementFlow({ userId, propertyId, propertyTitle, onSuccess }: { userId: string | null; propertyId?: string; propertyTitle?: string; onSuccess?: () => void }) {
  const [step, setStep] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [slots, setSlots] = useState<ReturnType<typeof visitSlots>>([])
  const [form, setForm] = useState({ purpose: '', timeline: '', loan_status: '', urgency_timeline: '', visit_date: '', name: '', phone: '', budget: '', disclaimer_accepted: false })
  const [result, setResult] = useState<{ pass: VipPass | null; summary: Record<string, string> } | null>(null)
  const requestId = useRef(''), title = useRef<HTMLHeadingElement>(null)
  const storageKey = `orenzaa-requirement:v2:${propertyId || 'general'}`
  useEffect(() => {
    setSlots(visitSlots())
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
      if (saved && Date.now() - saved.savedAt < 3600000) { setForm(saved.form); setStep(saved.step); requestId.current = saved.requestId || '' }
    } catch {}
  }, [storageKey])
  useEffect(() => { title.current?.focus() }, [step])
  const change = (key: string, value: string | boolean) => { requestId.current = ''; setForm(prev => ({ ...prev, [key]: value })); setError('') }
  const options = [PURPOSES, TIMELINES, FUNDING, slots.map(s => s.label)][step] || []
  const keys = ['purpose', 'timeline', 'loan_status', 'urgency_timeline'] as const
  const headings = ['What are you buying for?', 'When do you plan to purchase?', 'How will you fund your property?', 'Choose your preferred visit slot', 'Quick contact & confirmation']
  function choose(value: string) {
    const slot = slots.find(s => s.label === value)
    requestId.current = ''
    setForm(prev => ({ ...prev, [keys[step]]: value, ...(slot ? { visit_date: slot.date } : {}) }))
    setError(''); setStep(prev => prev + 1)
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('')
    const currentSlots = visitSlots()
    if (currentSlots.find(s => s.label === form.urgency_timeline)?.date !== form.visit_date) {
      setSlots(currentSlots); setStep(3); setError('The date has changed. Please choose your preferred visit slot again.'); return
    }
    if (!userId) {
      sessionStorage.setItem(storageKey, JSON.stringify({ form, step, savedAt: Date.now(), requestId: requestId.current }))
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`
      return
    }
    setBusy(true)
    try {
      requestId.current ||= crypto.randomUUID()
      const referral = document.cookie.match(/(?:^|;\s*)orenzaa_ref=([^;]+)/)?.[1]
      const response = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, property_id: propertyId || null, request_id: requestId.current, referrer_id: referral ? decodeURIComponent(referral) : null, whatsapp_consent: false }) })
      const body = await response.json()
      if (!response.ok) {
        if (response.status === 401) {
          sessionStorage.setItem(storageKey, JSON.stringify({ form, step, savedAt: Date.now(), requestId: requestId.current }))
          window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`
          return
        }
        throw new Error(body.error || 'Could not save your request. Please retry.')
      }
      setResult({ pass: body.pass, summary: body.summary }); sessionStorage.removeItem(storageKey); onSuccess?.()
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Please retry.') }
    finally { setBusy(false) }
  }
  if (result) return <div className="space-y-5" role="status">
    <section className="rounded-2xl border border-orange-200 bg-orange-50 p-5">
      <h2 className="text-xl font-bold">Your Requirement Summary</h2>
      <dl className="mt-4 space-y-3 text-sm">{Object.entries(result.summary || {}).map(([key, value]) => <div key={key}><dt className="text-slate-500">{key}</dt><dd className="font-medium">{value}</dd></div>)}</dl>
      <h3 className="mt-5 font-bold">Next Step</h3>
      <p className="mt-2 text-sm">{result.pass ? 'Your VIP Pass is ready. Orenzaa will confirm your requested visit with the property expert.' : 'Your requirement is saved. Orenzaa will shortlist suitable properties and coordinate your preferred visit slot.'} The slot is a request, not a confirmed appointment.</p>
    </section>
    {result.pass && <a href="/visits" className="inline-block text-sm font-semibold text-orange-700 underline">View your VIP Pass &amp; visit status</a>}
  </div>
  const progress = (step + 1) / 5
  return <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
    <div className="mb-6 flex items-center gap-4">
      <div role="progressbar" aria-label="Requirement progress" aria-valuemin={0} aria-valuemax={5} aria-valuenow={step + 1} className="relative h-16 w-16 shrink-0">
        <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="none" stroke="#e2e8f0" strokeWidth="5" /><circle cx="32" cy="32" r="27" fill="none" stroke="#f97316" strokeWidth="5" strokeLinecap="round" strokeDasharray={170} strokeDashoffset={170 * (1 - progress)} className="transition-all duration-300 motion-reduce:transition-none" /></svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold">{step + 1}/5</span>
      </div>
      <div><p className="text-sm text-orange-700">Step {step + 1} of 5</p><h2 ref={title} tabIndex={-1} className="text-lg font-bold outline-none">{headings[step]}</h2>{propertyTitle && <p className="mt-1 text-xs text-slate-500">{propertyTitle}</p>}</div>
    </div>
    {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {step < 4 ? <div className="grid gap-3">{options.map(value => <button type="button" key={value} onClick={() => choose(value)} aria-pressed={form[keys[step]] === value} className="rounded-xl border border-slate-200 p-4 text-left font-medium hover:border-orange-400 hover:bg-orange-50 focus-visible:ring-2 focus-visible:ring-orange-500">
      {value}{step === 3 && <span className="mt-1 block text-xs font-normal text-slate-500">{slots.find(s => s.label === value)?.date} · {slots.find(s => s.label === value)?.time} · subject to confirmation</span>}
    </button>)}</div> : <div className="space-y-4">
      <label className="block text-sm">Full name<input required minLength={2} maxLength={100} autoComplete="name" value={form.name} onChange={e => change('name', e.target.value)} className="input-dark mt-1" /></label>
      <label className="block text-sm">Phone / WhatsApp number<input required type="tel" autoComplete="tel" maxLength={25} value={form.phone} onChange={e => change('phone', e.target.value)} className="input-dark mt-1" /></label>
      <label className="block text-sm">Budget (optional)<select value={form.budget} onChange={e => change('budget', e.target.value)} className="input-dark mt-1"><option value="">Prefer to discuss</option>{REQUIREMENT_BUDGETS.map(b => <option key={b}>{b}</option>)}</select></label>
      <label className="flex items-start gap-2 text-xs leading-relaxed"><input type="checkbox" required checked={form.disclaimer_accepted} onChange={e => change('disclaimer_accepted', e.target.checked)} /> <span>I consent to Orenzaa contacting me about this requirement and coordinating my visit. I have read the <a href="/privacy" className="underline">Privacy Policy</a> and understand that I must independently verify property documents and charges before making any payment.</span></label>
      <button disabled={busy} className="w-full rounded-xl bg-orange-500 p-3 font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : userId ? 'Submit requirement' : 'Sign in & submit'}</button>
    </div>}
    {step > 0 && <button type="button" disabled={busy} onClick={() => { setStep(s => s - 1); setSlots(visitSlots()); setError('') }} className="mt-4 text-sm text-slate-600 underline">Back</button>}
  </form>
}
