'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
const metrics = {
  impression: 'Card impressions',
  view: 'Detail views',
  lead: 'Enquiries',
  referred: 'Partner enquiries',
  paid: 'Paid dossiers',
  unlocks: 'Dealer unlocks',
}
type Metric = keyof typeof metrics
type Row = { id: string; title: string } & Partial<Record<Metric, number>>
const keys = Object.keys(metrics) as Metric[]
export default function DiscoveryReport() {
  const [days, period] = useState(7),
    [rows, save] = useState<Row[] | null>(),
    [retry, refresh] = useState(0)
  useEffect(() => {
    let active = true
    save(undefined)
    void Promise.resolve(createClient().rpc('discovery_report', { days }))
      .then(({ data, error }) => {
        if (active) save(error ? null : data)
      })
      .catch(() => {
        if (active) save(null)
      })
    return () => {
      active = false
    }
  }, [days, retry])
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Property activity</h2>
        <select
          aria-label="Reporting period"
          className="rounded-xl border p-2"
          value={days}
          onChange={(e) => period(Number(e.target.value))}
        >
          {[1, 7, 30, 90].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? 'Today' : 'Last ' + n + ' days'} · IST
            </option>
          ))}
        </select>
        <button onClick={() => refresh(retry + 1)}>Refresh</button>
      </div>
      {rows === undefined ? (
        'Loading activity…'
      ) : rows === null ? (
        'Activity unavailable. Please refresh.'
      ) : !rows.length ? (
        'No activity in this period.'
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
            {keys.map((k) => (
              <div key={k} className="rounded-xl bg-slate-50 p-3 text-sm">
                {metrics[k]}
                <strong className="block text-2xl">
                  {rows
                    .reduce((a, r) => a + (r[k] || 0), 0)
                    .toLocaleString('en-IN')}
                </strong>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr>
                  <th className="min-w-44 text-left">Listing</th>
                  {keys.map((k) => (
                    <th className="p-2" key={k}>
                      {metrics[k]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="py-3 text-left">{r.title}</td>
                    {keys.map((k) => (
                      <td className="p-2" key={k}>
                        {r[k] || 0}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Counts reflect events, including repeat views. Partner enquiries are
            included in enquiries. Paid dossiers exclude payments under refund
            review.
          </p>
        </>
      )}
    </section>
  )
}
