'use client'
import { useState, useMemo, useEffect } from 'react'
import PropertyCard from '@/components/PropertyCard'
import type { Property } from '@/lib/supabase/types'
import { createClient } from '@/lib/supabase/client'
import { generatePropertyTags } from '@/lib/property-tags'
import { builderOptions, matchesBuilder, normalizeCity, CITY_BUILDERS } from '@/lib/builders'
import { BUYER_PERSONAS, matchesBuyer, matchesBudget } from '@/lib/property-personas'

const TYPE_OPTIONS = [
  { id: 'all', label: 'All properties' },
  { id: 'residential', label: 'Residential' },
  { id: 'commercial', label: 'Commercial' },
  { id: 'institutional', label: 'Institutional' },
  { id: 'land', label: 'Land & Plots' },
] as const
type TypeOption = typeof TYPE_OPTIONS[number]['id']

const BHK_OPTIONS = ['3', '4']
const STATUS_OPTIONS = ['Ready to Move', 'Under Construction', 'New Launch'] as const
const SALE_OPTIONS = [
  { label: '₹50L–₹1Cr', min: 5000000, max: 10000000 },
  { label: '₹1Cr–₹5Cr', min: 10000000, max: 50000000 },
  { label: '₹5Cr+', min: 50000000, max: Infinity },
]
const SORT_OPTIONS = [
  { value: 'featured',   label: '⭐ Featured' },
  { value: 'newest',     label: 'Newest'       },
  { value: 'price_asc',  label: 'Price ↑'      },
  { value: 'price_desc', label: 'Price ↓'      },
] as const
type SortOption = typeof SORT_OPTIONS[number]['value']

type Filters = {
  builder: string
  buyer: string
  search: string; type: TypeOption; cities: string[]; bhk: string[]
  budget: number | null; status: string[]; sort: SortOption; tag: string
}
const DEFAULT: Filters = { builder: '', buyer: 'all', search: '', type: 'all', cities: [], bhk: [], budget: null, status: [], sort: 'featured', tag: '' }

function countActive(f: Filters) {
  return (f.builder ? 1 : 0) + (f.type !== 'all' ? 1 : 0) + (f.cities.length > 0 ? 1 : 0) + (f.bhk.length > 0 ? 1 : 0) +
    (f.budget !== null ? 1 : 0) + (f.status.length > 0 ? 1 : 0) +
    (f.tag ? 1 : 0) + (f.sort !== 'featured' ? 1 : 0) + (f.buyer !== 'all' ? 1 : 0)
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} suppressHydrationWarning className={`chip ${active ? 'chip-active' : ''}`}>
      {children}
    </button>
  )
}

export default function PropertiesClient({
  properties,
  userId,
  initialTag = '',
  initialSearch = '',
  initialBhk = '',
  initialBudget = '',
  initialBuyer = 'all', initialBuilder = '', initialCity = '', initialType = 'all', rental=false,
}: {
  properties: Property[]
  userId?: string
  initialTag?: string
  initialSearch?: string
  initialBhk?: string
  initialBudget?: string
  initialBuilder?: string; initialCity?: string; initialType?: string; rental?:boolean
  initialBuyer?: string
}) {
  const BUDGET_OPTIONS = rental ? [{label:'₹25K–₹50K',min:25000,max:50000},{label:'₹50K–₹1L',min:50000,max:100000},{label:'₹1L+',min:100000,max:Infinity}] : SALE_OPTIONS
  const parsedBudget = /^\d+$/.test(initialBudget) && Number(initialBudget) < BUDGET_OPTIONS.length ? Number(initialBudget) : null
  const [f, setF] = useState<Filters>({ ...DEFAULT, builder: builderOptions(initialCity ? [initialCity] : []).includes(initialBuilder) ? initialBuilder : '', cities: initialCity ? [normalizeCity(initialCity)] : [], type: TYPE_OPTIONS.some(t => t.id === initialType) ? initialType as TypeOption : 'all', buyer: BUYER_PERSONAS.some(x => x.id === initialBuyer) ? initialBuyer : 'all', tag: initialTag, search: initialSearch, bhk: ['3', '4'].includes(initialBhk) ? [initialBhk] : [], budget: parsedBudget })
  const [showFilters, setShowFilters] = useState(false)
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!userId) return
    const supabase = createClient()
    supabase.from('saved_properties')
      .select('property_id')
      .eq('user_id', userId)
      .then(({ data }) => {
        if (data) setSavedIds(new Set(data.map(d => d.property_id)))
      })
  }, [userId])

  const toggle = <K extends 'cities' | 'bhk' | 'status'>(key: K, val: string) =>
    setF(prev => ({
      ...prev,
      ...(key === 'cities' ? { builder: '' } : {}),
      [key]: (prev[key] as string[]).includes(val)
        ? (prev[key] as string[]).filter(v => v !== val)
        : [...(prev[key] as string[]), val],
    }))

  const activeCount = countActive(f)
  const isFiltered = !!f.search || activeCount > 0

  const filtered = useMemo(() => {
    let list = properties.filter(p => {
      if (!p.is_active || !matchesBuilder(p.builder, f.builder, f.cities)) return false
      if (!matchesBuyer(p, f.buyer)) return false
      if (f.search) {
        const q = f.search.toLowerCase()
        if (!p.title.toLowerCase().includes(q) &&
            !p.builder?.toLowerCase().includes(q) &&
            !p.city?.toLowerCase().includes(q) &&
            !p.sector?.toLowerCase().includes(q) &&
            !p.locality?.toLowerCase().includes(q)) return false
      }
      const pillar = p.property_pillar || (p.property_category === 'plot' ? 'land' : p.property_category === 'commercial' ? 'commercial' : 'residential')
      if (f.type !== 'all' && pillar !== f.type) return false
      if (f.cities.length && !f.cities.some(c => normalizeCity(p.city || '').toLowerCase() === c.toLowerCase())) return false
      if (f.bhk.length && !f.bhk.some(b => p.bhk?.includes(b))) return false
      if (f.status.length && !f.status.includes(p.status || '')) return false
      if (f.budget !== null) {
        const { min, max } = BUDGET_OPTIONS[f.budget]
        if (rental ? Number(p.monthly_rent)<min||Number(p.monthly_rent)>=max : !matchesBudget(p, min, max)) return false
      }
      if (!rental && f.budget===null && Number(p.price_min||0)<15000000) return false
      if (f.tag) {
        const propTags = generatePropertyTags(p).map(t => t.replace('#', '').toLowerCase())
        if (!propTags.includes(f.tag.toLowerCase())) return false
      }
      return true
    })

    if (f.sort === 'price_asc')  list = [...list].sort((a, b) => (a.monthly_rent ?? a.price_min ?? Infinity) - (b.monthly_rent ?? b.price_min ?? Infinity))
    else if (f.sort === 'price_desc') list = [...list].sort((a, b) => (b.price_max ?? b.monthly_rent ?? b.price_min ?? 0) - (a.price_max ?? a.monthly_rent ?? a.price_min ?? 0))
    else if (f.sort === 'newest') list = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at))
    else list = [...list].sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0))

    return list
  }, [properties, f])

  const FilterPanel = () => (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xs text-[#9CA3AF] font-700 uppercase tracking-wider mb-2">Property Type</p>
        <div className="flex flex-wrap gap-2">
          {TYPE_OPTIONS.map(opt => (
            <Chip key={opt.id} active={f.type === opt.id}
              onClick={() => setF(p => ({
                ...p,
                type: opt.id,
                bhk: opt.id === 'land' ? [] : p.bhk,
              }))}>
              {opt.label}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <label className="text-xs text-[#9CA3AF] font-700 uppercase tracking-wider mb-2 block">
          City / District
          <select className="input-dark text-sm mt-2 font-normal normal-case" value=""
            onChange={e => { if (e.target.value && !f.cities.includes(e.target.value)) toggle('cities', e.target.value) }}>
            <option value="">Select City / Micro-market</option>
            {[...new Set([...Object.keys(CITY_BUILDERS), ...properties.map(p => normalizeCity(p.city || '')).filter(Boolean)])].sort().map(city => <option key={city} value={city}>{city}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          {f.cities.map(city => <Chip key={city} active onClick={() => toggle('cities', city)}>{city} ✕</Chip>)}
        </div>
      </div>

      <label className="text-xs font-semibold text-slate-600">Builder / Developer
        <select aria-label="Builder / Developer" className="input-dark mt-2 text-sm" value={f.builder} onChange={e => setF(p => ({ ...p, builder: e.target.value }))}>
          <option value="">All builders / developers</option>{builderOptions(f.cities).map(b => <option key={b}>{b}</option>)}
        </select>
      </label>
      {[
        { label: 'BHK',    items: BHK_OPTIONS,                                  key: 'bhk'    as const, labelFn: (b: string) => `${b} BHK` },
        { label: 'Status', items: STATUS_OPTIONS as unknown as string[],         key: 'status' as const },
      ].filter(({ key }) => !(key === 'bhk' && f.type === 'land'))
      .map(({ label, items, key, labelFn }) => (
        <div key={label}>
          <p className="text-xs text-[#9CA3AF] font-700 uppercase tracking-wider mb-2">{label}</p>
          <div className="flex flex-wrap gap-2">
            {items.map(item => (
              <Chip key={item} active={(f[key] as string[]).includes(item)} onClick={() => toggle(key, item)}>
                {labelFn ? labelFn(item) : item}
              </Chip>
            ))}
          </div>
        </div>
      ))}

      <div>
        <p className="text-xs text-[#9CA3AF] font-700 uppercase tracking-wider mb-2">Budget</p>
        <div className="flex flex-wrap gap-2">
          {BUDGET_OPTIONS.map((opt, i) => (
            <Chip key={opt.label} active={f.budget === i}
              onClick={() => setF(p => ({ ...p, budget: p.budget === i ? null : i }))}>
              {opt.label}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs text-[#9CA3AF] font-700 uppercase tracking-wider mb-2">Sort By</p>
        <div className="flex flex-wrap gap-2">
          {SORT_OPTIONS.map(s => (
            <Chip key={s.value} active={f.sort === s.value}
              onClick={() => setF(p => ({ ...p, sort: s.value }))}>
              {s.label}
            </Chip>
          ))}
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Search + filter toggle */}
      <div className="flex gap-2 mb-5">
        <div className="relative flex-1">
          <svg aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
            width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input type="text" placeholder="Search by name, builder, city…"
            className="input-dark text-sm"
            style={{ paddingLeft: '2.75rem' }}
            value={f.search}
            onChange={e => setF(p => ({ ...p, search: e.target.value }))}
            suppressHydrationWarning />
        </div>
        <button onClick={() => setShowFilters(v => !v)} suppressHydrationWarning
          className="lg:hidden relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-600 transition-all"
          style={{
            background: showFilters ? '#FFF7ED' : '#FFFFFF',
            border: `1px solid ${showFilters ? '#FED7AA' : '#E5E7EB'}`,
            color: showFilters ? '#FB923C' : '#6B7280',
          }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="11" y1="18" x2="13" y2="18"/>
          </svg>
          Filters
          {activeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-xs font-800 bg-[#FB923C] text-white">
              {activeCount}
            </span>
          )}
        </button>
        {isFiltered && (
          <button onClick={() => setF(DEFAULT)} suppressHydrationWarning
            className="hidden sm:flex items-center gap-1 text-sm text-[#6B7280] hover:text-[#111827] whitespace-nowrap px-3 transition-colors">
            ✕ Clear
          </button>
        )}
      </div>

      <fieldset className="mb-6">
        <legend className="mb-2 text-sm font-semibold text-slate-800">Who are you buying for?</legend>
        <div className="flex flex-wrap gap-2">
          {BUYER_PERSONAS.map(option => <button key={option.id} type="button" aria-pressed={f.buyer === option.id}
            onClick={() => setF(prev => ({ ...prev, buyer: option.id }))}
            className={`max-w-full rounded-full border px-3 py-2 text-left text-xs font-medium transition-colors ${f.buyer === option.id ? 'border-amber-400 bg-amber-100 text-amber-950' : 'border-slate-200 bg-white text-slate-700 hover:bg-amber-50'}`}>
            {option.label}
          </button>)}
        </div>
      </fieldset>
      <div className="flex gap-6">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block w-60 flex-shrink-0">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sticky top-20">
            <div className="flex items-center justify-between mb-5">
              <span className="font-heading font-700 text-sm text-[#111827]">Filters</span>
              {activeCount > 0 && (
                <span className="text-xs font-800 px-2 py-0.5 rounded-full bg-orange-50 text-[#FB923C] border border-orange-200">
                  {activeCount} active
                </span>
              )}
            </div>
            <FilterPanel />
            {isFiltered && (
              <button onClick={() => setF(DEFAULT)} suppressHydrationWarning
                className="mt-5 w-full text-xs text-[#9CA3AF] hover:text-[#374151] transition-colors text-center">
                Clear all filters
              </button>
            )}
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          {/* Mobile filter panel */}
          {showFilters && (
            <div className="lg:hidden bg-white border border-[#E5E7EB] rounded-2xl p-5 mb-4">
              <FilterPanel />
              {isFiltered && (
                <button onClick={() => { setF(DEFAULT); setShowFilters(false) }} suppressHydrationWarning
                  className="mt-4 w-full text-xs text-[#9CA3AF] hover:text-[#374151] text-center">
                  Clear all
                </button>
              )}
            </div>
          )}

          {/* Active chips row */}
          {(activeCount > 0) && (
            <div className="flex flex-wrap gap-2 mb-4">
              {f.builder && <button onClick={() => setF(p => ({ ...p, builder: '' }))} className="rounded-full border border-orange-200 px-3 py-1 text-xs">{f.builder} ✕</button>}
              {f.type !== 'all' && (
                <button onClick={() => setF(p => ({ ...p, type: 'all' }))} suppressHydrationWarning
                  className="flex items-center gap-1 text-xs px-3 py-1 rounded-full font-600 bg-orange-50 text-[#FB923C] border border-orange-200">
                  {TYPE_OPTIONS.find(t => t.id === f.type)?.label} ✕
                </button>
              )}
              {f.tag && (
                <button onClick={() => setF(p => ({ ...p, tag: '' }))} suppressHydrationWarning
                  className="flex items-center gap-1 text-xs px-3 py-1 rounded-full font-600 bg-orange-50 text-[#FB923C] border border-orange-200">
                  #{f.tag} ✕
                </button>
              )}
              {f.cities.map(c => (
                <button key={c} onClick={() => toggle('cities', c)} suppressHydrationWarning
                  className="flex items-center gap-1 text-xs px-3 py-1 rounded-full font-600 bg-orange-50 text-[#FB923C] border border-orange-200">
                  {c} ✕
                </button>
              ))}
              {f.bhk.map(b => (
                <button key={b} onClick={() => toggle('bhk', b)} suppressHydrationWarning
                  className="flex items-center gap-1 text-xs px-3 py-1 rounded-full font-600 bg-orange-50 text-[#FB923C] border border-orange-200">
                  {b} BHK ✕
                </button>
              ))}
              {f.budget !== null && (
                <button onClick={() => setF(p => ({ ...p, budget: null }))} suppressHydrationWarning
                  className="flex items-center gap-1 text-xs px-3 py-1 rounded-full font-600 bg-orange-50 text-[#FB923C] border border-orange-200">
                  {BUDGET_OPTIONS[f.budget].label} ✕
                </button>
              )}
              {f.status.map(s => (
                <button key={s} onClick={() => toggle('status', s)} suppressHydrationWarning
                  className="flex items-center gap-1 text-xs px-3 py-1 rounded-full font-600 bg-orange-50 text-[#FB923C] border border-orange-200">
                  {s} ✕
                </button>
              ))}
            </div>
          )}

          {/* Count */}
          <p className="text-[#6B7280] text-sm mb-5">
            <span className="text-[#111827] font-700">{filtered.length}</span>{' '}
            {filtered.length === 1 ? 'property' : 'properties'} found
          </p>

          {filtered.length > 0 ? (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {filtered.map(p => <PropertyCard key={p.id} property={p} userId={userId} savedIds={savedIds} />)}
            </div>
          ) : (
            <div className="text-center py-20 bg-white border border-[#E5E7EB] rounded-2xl">
              <div className="mb-4 flex justify-center text-slate-400" aria-hidden="true">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4.2 4.2" /></svg>
              </div>
              <h3 className="font-heading text-xl font-700 mb-2 text-[#111827]">No properties found</h3>
              <p className="text-[#6B7280] text-sm mb-5">Try adjusting your filters or search terms</p><a className="block mb-4 font-semibold underline" href="/requirement">Post a property requirement</a>
              {isFiltered && (
                <button onClick={() => setF(DEFAULT)} className="btn-outline text-sm px-5 py-2.5" suppressHydrationWarning>
                  Clear all filters
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
