'use client'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { Property } from '@/lib/supabase/types'
import { propertyPath } from '@/lib/property-sharing'
const compare = 'orz.compare',
  recent = 'orz.recent'
function read(key: string) {
  try {
    return localStorage.getItem(key) || '[]'
  } catch {
    return '[]'
  }
}
function ids(raw: string): string[] {
  try {
    const a = JSON.parse(raw)
    return Array.isArray(a)
      ? a
          .filter((v) => typeof v === 'string' && /^[a-f0-9-]{36}$/i.test(v))
          .slice(0, 6)
      : []
  } catch {
    return []
  }
}
function write(key: string, values: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(values))
    window.dispatchEvent(new Event('orz-shelf'))
    return true
  } catch {
    return false
  }
}
function subscribe(fn: () => void) {
  window.addEventListener('storage', fn)
  window.addEventListener('orz-shelf', fn)
  return () => {
    window.removeEventListener('storage', fn)
    window.removeEventListener('orz-shelf', fn)
  }
}
function useList(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => read(key),
    () => '[]',
  )
}
export function Compare({ id }: { id: string }) {
  const list = ids(useList(compare)),
    chosen = list.includes(id)
  const [error, set] = useState('')
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button
        className="font-semibold text-slate-700 underline"
        aria-pressed={chosen}
        onClick={() => {
          if (!chosen && list.length >= 3)
            return set('Remove a property to compare another.')
          set(
            write(
              compare,
              chosen ? list.filter((x) => x !== id) : [...list, id],
            )
              ? ''
              : 'Enable browser storage to compare.',
          )
        }}
      >
        {chosen ? 'Remove from comparison' : '+ Compare'}
      </button>
      {list.length > 0 && (
        <button
          className="rounded-full bg-slate-900 px-3 py-1 text-white"
          onClick={() => window.dispatchEvent(new Event('orz-open'))}
        >
          Compare ({list.length}/3)
        </button>
      )}
      <span role="status">{error}</span>
    </div>
  )
}
export default function PropertyShelf({ view }: { view?: string }) {
  const c = useList(compare),
    r = useList(recent),
    dialog = useRef<HTMLDialogElement>(null)
  const [items, save] = useState<Property[]>([]),
    [error, set] = useState(false)
  useEffect(() => {
    if (view)
      write(
        recent,
        [view, ...ids(read(recent)).filter((x) => x !== view)].slice(0, 6),
      )
    const open = () => dialog.current?.showModal()
    window.addEventListener('orz-open', open)
    return () => window.removeEventListener('orz-open', open)
  }, [view])
  useEffect(() => {
    const all = [...new Set([...ids(c), ...ids(r)])]
    if (!all.length) return
    let alive = true
    void Promise.resolve(
      createClient()
        .from('properties')
        .select(
          'id,title,city,locality,listing_intent,monthly_rent,price_min,carpet_area,super_area,status,builder,rera_number,possession_date',
        )
        .in('id', all)
        .eq('is_active', true)
        .or('media_review_status.is.null,media_review_status.neq.rejected'),
    )
      .then(({ data, error }) => {
        if (alive) {
          set(!!error)
          save((data || []) as Property[])
        }
      })
      .catch(() => {
        if (alive) set(true)
      })
    return () => {
      alive = false
    }
  }, [c, r])
  const find = (id: string) => items.find((p) => p.id === id)
  const past = ids(r).filter((id) => id !== view && find(id))
  const selected = ids(c)
  return (
    <>
      {(past.length > 0 || selected.length > 0) && (
        <section className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 text-sm">
          {selected.length > 0 && (
            <button
              className="rounded-xl bg-slate-900 px-4 py-2 text-white"
              onClick={() => dialog.current?.showModal()}
            >
              Compare ({selected.length}/3)
            </button>
          )}
          {past.length > 0 && (
            <>
              <strong>Recently viewed</strong>
              <button className="underline" onClick={() => write(recent, [])}>
                Clear history
              </button>
              <div className="flex w-full gap-2 overflow-auto pb-1">
                {past.map((id) => (
                  <Link
                    className="shrink-0 rounded-full border bg-white px-3 py-2"
                    key={id}
                    href={propertyPath(id, find(id)!.title)}
                  >
                    {find(id)!.title}
                  </Link>
                ))}
              </div>
            </>
          )}
        </section>
      )}
      <dialog
        ref={dialog}
        aria-label="Compare properties"
        className="fixed inset-0 m-auto max-h-[85dvh] w-[95vw] max-w-4xl rounded-2xl p-4 backdrop:bg-black/50"
      >
        <div className="mb-4 flex justify-between">
          <strong>Compare up to 3 properties</strong>
          <button onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {selected.length < 2 && (
          <p>Select another listing to compare side by side.</p>
        )}
        {error && <p>Could not load listings. Please refresh.</p>}
        <div className="overflow-auto">
          <table className="w-full text-left text-sm">
            <tbody>
              {[
                'Property',
                'Price',
                'Location',
                'Carpet area',
                'Super area',
                'Builder',
                'Status',
                'Possession',
                'RERA',
                'Selection',
              ].map((label, i) => (
                <tr key={label} className="border-t">
                  <th className="sticky left-0 bg-slate-50 p-2">{label}</th>
                  {selected.map((id) => {
                    const p = find(id),
                      rent = p?.listing_intent === 'rent',
                      price = rent ? p?.monthly_rent : p?.price_min
                    return (
                      <td key={id} className="min-w-40 p-3">
                        {i === 9 ? (
                          <button
                            className="underline"
                            onClick={() =>
                              write(
                                compare,
                                selected.filter((x) => x !== id),
                              )
                            }
                          >
                            Remove
                          </button>
                        ) : !p ? (
                          '—'
                        ) : (
                          [
                            <Link
                              key={id}
                              className="font-bold underline"
                              href={propertyPath(id, p.title)}
                            >
                              {p.title}
                            </Link>,
                            price
                              ? '₹' +
                                Number(price).toLocaleString('en-IN') +
                                (rent ? '/month' : ' onwards')
                              : null,
                            [p.locality, p.city].filter(Boolean).join(', '),
                            p.carpet_area && p.carpet_area + ' sq.ft.',
                            p.super_area && p.super_area + ' sq.ft.',
                            p.builder,
                            p.status,
                            p.possession_date,
                            p.rera_number,
                          ][i] || 'To confirm'
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </dialog>
    </>
  )
}
