'use client'
import { useEffect, useState } from 'react'

type Job = { id: string; title: string; property_id: string; state: string; post_id: string | null; error: string | null; created_at: string; updated_at: string }
type Status = { connection: { connected: boolean; name?: string; auto_post?: boolean; expires_at?: string }; jobs: Job[] }
export default function SocialClient({ properties }: { properties: { id: string; title: string; photos: string[] | null }[] }) {
  const [data, setData] = useState<Status | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState(properties[0]?.id || '')
  async function refresh() {
    try {
      const res = await fetch('/api/linkedin/manage', { cache: 'no-store' }), body = await res.json()
      if (!res.ok) throw new Error(body.error)
      setData(body)
    } catch { setMessage('Could not load LinkedIn settings. Sign in as admin and refresh.') }
  }
  useEffect(() => {
    void refresh()
    const status = new URLSearchParams(window.location.search).get('status')
    if (status) setMessage(status === 'connected' ? 'LinkedIn connected. Auto-post applies to new publications; existing listings are not posted automatically.' : 'Connection failed. Check the callback URL and app permissions, then reconnect.')
    const interval = setInterval(refresh, 10000)
    return () => clearInterval(interval)
  }, [])
  async function action(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true); setMessage('')
    try {
      const res = await fetch('/api/linkedin/manage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...extra }) })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error)
      setMessage(action === 'share' ? 'Post queued. Follow its status below. Repeated clicks within two minutes use the same request.' : 'Settings updated.')
      await refresh()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Please retry.') }
    finally { setBusy(false) }
  }
  const connection = data?.connection
  const expired = connection?.expires_at ? new Date(connection.expires_at).getTime() <= Date.now() : true
  const property = properties.find(p => p.id === selected)
  const canPost = connection?.connected && !expired
  return <div className="mx-auto max-w-4xl space-y-6">
    <h1 className="text-2xl font-bold">LinkedIn publishing</h1>
    <p className="text-sm text-slate-600">Publish a property photo, price, location and Orenzaa link to your connected personal profile. Business page posting needs separate LinkedIn approval and is not enabled here.</p>
    {message && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">{message}</p>}
    <section className="space-y-4 rounded-2xl border bg-white p-5">
      <h2 className="font-semibold">{connection?.connected ? `Connected: ${connection.name}` : 'Connect your personal profile'}</h2>
      {connection?.expires_at && <p className="text-sm">{expired ? 'Connection expired. Reconnect to post.' : `Access expires: ${new Date(connection.expires_at).toLocaleDateString('en-IN')}`}</p>}
      <p className="text-sm text-slate-600">Connecting authorizes Orenzaa to publish new approved listings automatically with their first photo. You can pause auto-post or disconnect below. Existing listings can be shared individually. Read our <a href="/privacy" className="underline">Privacy Policy</a>.</p>
      <form action="/api/linkedin/connect" method="post"><button className="rounded-lg bg-blue-700 px-4 py-2 text-white">{connection?.connected ? 'Reconnect LinkedIn' : 'Connect LinkedIn'}</button></form>
      {connection?.connected && <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!connection.auto_post} disabled={busy} onChange={e => action('toggle', { enabled: e.target.checked })} />Auto-post new approved listings</label>
        <button disabled={busy} className="text-sm underline" onClick={() => action('disconnect')}>Disconnect &amp; remove connection data</button>
      </div>}
    </section>
    <section className="space-y-4 rounded-2xl border bg-white p-5">
      <h2 className="font-semibold">Share a property / Share Again</h2>
      <select aria-label="Property to share" value={selected} onChange={e => setSelected(e.target.value)} className="w-full min-w-0 rounded-lg border p-3">{properties.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
      {property?.photos?.[0] ? <img src={property.photos[0]} alt={property.title} className="max-h-56 w-full rounded-xl object-contain" /> : <p className="text-sm">Add a photo to this listing before sharing.</p>}
      <button disabled={busy || !canPost || !property?.photos?.[0]} onClick={() => action('share', { property_id: selected })} className="rounded-lg bg-orange-500 px-5 py-3 font-semibold text-white disabled:opacity-40">Share photo on LinkedIn</button>
    </section>
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Recent posts</h2><button disabled={busy || !canPost} className="text-sm underline" onClick={() => action('drain')}>Resume queued posts</button></div>
      {data?.jobs.length === 0 && <p className="text-sm text-slate-500">No posts yet. Connecting does not publish your existing catalog.</p>}
      {data?.jobs.map(job => {
        const stale = ['processing', 'submitting'].includes(job.state) && Date.now() - new Date(job.updated_at).getTime() > 180000
        return <div key={job.id} className="space-y-2 rounded-xl border bg-white p-4">
          <p className="font-medium">{job.title}</p>
          <p className="text-sm">{stale ? 'Outcome needs checking — review LinkedIn before sharing again' : job.state} · {new Date(job.created_at).toLocaleString('en-IN')}</p>
          {job.error && <p className="text-sm text-amber-800">{job.error}</p>}
          {job.post_id && /^urn:li:(share|ugcPost):\d+$/.test(job.post_id) && <a href={`https://www.linkedin.com/feed/update/${job.post_id}/`} target="_blank" rel="noopener noreferrer" className="mr-4 text-sm underline">View post</a>}
          <button disabled={busy || !canPost || ['queued', 'processing', 'submitting'].includes(job.state)} onClick={() => action('share', { property_id: job.property_id })} className="text-sm underline disabled:opacity-40">Share Again</button>
        </div>
      })}
    </section>
  </div>
}
