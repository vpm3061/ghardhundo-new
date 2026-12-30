'use client'
import { useState } from 'react'
import { CITY_BUILDERS, builderOptions } from '@/lib/builders'
import { BUYER_PERSONAS } from '@/lib/property-personas'
export default function DiscoverySearch({
  cities = [],
}: {
  cities?: string[]
}) {
  const [city, setCity] = useState(''),
    [builder, setBuilder] = useState('')
  const [rent, setRent] = useState(false)
  const [expanded, expand] = useState(false)
  const style =
    'min-w-0 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700'
  return (
    <form
      action="/properties"
      className="grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
        {['Buy', 'Rent'].map((v, i) => (
          <label
            key={v}
            className={
              'cursor-pointer rounded-full text-xs sm:text-base px-3 py-2 font-semibold ' +
              (rent === !!i ? 'bg-slate-900 text-white' : 'bg-slate-100')
            }
          >
            <input
              type="radio"
              className="sr-only"
              name="intent"
              value={v.toLowerCase()}
              checked={rent === !!i}
              onChange={() => setRent(!!i)}
            />
            {v} · {i ? '₹25,000+/month' : '₹1.5 Cr+'}
          </label>
        ))}
      </div>
      <input
        name="search"
        aria-label="Search properties"
        placeholder="Project, builder or location"
        className={style}
      />
      <button
        type="button"
        className="sm:hidden text-sm font-semibold"
        aria-expanded={expanded}
        onClick={() => expand(!expanded)}
      >
        {expanded ? 'Hide filters' : 'More filters'}
      </button>
      <div className={expanded ? 'contents' : 'hidden sm:contents'}>
        <select
          name="city"
          aria-label="City"
          value={city}
          onChange={(e) => {
            setCity(e.target.value)
            setBuilder('')
          }}
          className={style}
        >
          <option value="">All cities</option>
          {[...new Set([...Object.keys(CITY_BUILDERS), ...cities])]
            .sort()
            .map((c) => (
              <option key={c}>{c}</option>
            ))}
        </select>
        <select
          name="builder"
          aria-label="Builder / Developer"
          value={builder}
          onChange={(e) => setBuilder(e.target.value)}
          className={style}
        >
          <option value="">All builders / developers</option>
          {builderOptions(city ? [city] : []).map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select name="type" aria-label="Property Type" className={style}>
          <option value="all">All property types</option>
          {['residential', 'commercial', 'institutional', 'land'].map((t) => (
            <option key={t} value={t}>
              {t === 'land' ? 'Land & Plots' : t[0].toUpperCase() + t.slice(1)}
            </option>
          ))}
        </select>
        {!rent && (
          <select name="budget" aria-label="Budget" className={style}>
            <option value="">₹1.5 Cr+</option>
            <option value="0">₹50L–₹1Cr</option>
            <option value="1">₹1Cr–₹5Cr</option>
            <option value="2">₹5Cr+</option>
          </select>
        )}
        <select name="buyer" aria-label="Buyer suitability" className={style}>
          {BUYER_PERSONAS.map((b) => (
            <option key={b.id} value={b.id}>
              {b.id === 'all' ? 'All buyer types' : b.label}
            </option>
          ))}
        </select>
      </div>
      <button className="rounded-xl bg-orange-500 p-3 font-semibold text-white sm:col-span-2 lg:col-span-3">
        Search Properties
      </button>
    </form>
  )
}
