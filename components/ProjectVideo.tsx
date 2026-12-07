'use client'

import { useState } from 'react'

export default function ProjectVideo({ url, poster }: { url?: string | null; poster?: string }) {
  const [failed, setFailed] = useState(false)
  if (!url) return null
  try { if (new URL(url).protocol !== 'https:') return null } catch { return null }
  return <section className="my-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="project-walkthrough">
    <h2 id="project-walkthrough" className="mb-3 text-lg font-semibold text-slate-900">Project Walkthrough</h2>
    {!failed ? <video key={url} controls playsInline preload="none" poster={poster}
      aria-label="Ganpati Capital Court project walkthrough"
      className="aspect-video w-full rounded-xl bg-black object-contain"
      onError={() => setFailed(true)}>
      <source src={url} type="video/mp4" />
      Your browser cannot play this video. Use the link below to open it.
    </video> : <p role="status" className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Video playback is unavailable here. You can open the walkthrough using the link below.</p>}
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
      <p>Developer’s project presentation; illustrative visuals, not a specific unit inspection.</p>
      <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-orange-700 underline">Open video</a>
    </div>
  </section>
}
