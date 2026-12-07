'use client'
type Attribution = { token: string; partnerId: string; expiresAt: string }
let pending: Promise<void> | null = null
export function captureAttribution(): Promise<void> {
  if (pending) return pending
  pending = (async () => {
    const ref = new URL(window.location.href).searchParams.get('ref')
    let saved: Attribution | null = null
    try { saved = JSON.parse(localStorage.getItem('orenzaa-attribution') || sessionStorage.getItem('orenzaa-attribution') || 'null') } catch {}
    if (saved && Date.parse(saved.expiresAt) <= Date.now()) { saved = null; try { localStorage.removeItem('orenzaa-attribution'); sessionStorage.removeItem('orenzaa-attribution') } catch {} }
    if (!ref && !saved && !document.cookie.includes('orenzaa_ref=')) return
    const response = await fetch('/api/referral', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref, token: saved?.token }) })
    if (!response.ok) throw new Error('Could not save your referral. Please retry.')
    const data = await response.json()
    if (data.attribution) {
      try { localStorage.setItem('orenzaa-attribution', JSON.stringify(data.attribution)); sessionStorage.setItem('orenzaa-attribution', JSON.stringify(data.attribution)) } catch {}
    }
  })().finally(() => { pending = null })
  return pending
}
