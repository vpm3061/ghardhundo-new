import type { Property } from '@/lib/supabase/types'
import { propertyCosts } from '@/lib/property-costs'

export default function PriceBreakdown({ property }: { property: Property }) {
  const isRent = property.listing_intent === 'rent' || (!property.listing_intent && property.property_category === 'rental')
  if (isRent) {
    const allTerms: [string, number | string | null | undefined][] = [
      ['Monthly rent', property.monthly_rent],
      ['Security deposit', property.security_deposit_amount],
      ['Advance terms', property.advance_terms],
      ['Lease duration (months)', property.lease_duration_months],
    ]
    const terms = allTerms.filter(([, value]) => value != null && value !== '')
    if (!terms.length) return null
    return <details className="my-5 rounded-2xl border border-slate-200 bg-white p-5" open>
      <summary className="cursor-pointer font-bold text-slate-800">Rent and lease terms</summary>
      <dl className="mt-4 space-y-3 text-sm">
        {terms.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-slate-600">{label}</dt>
            <dd className="shrink-0 font-medium text-slate-800">{typeof value === 'number' ? `INR ${value.toLocaleString('en-IN')}` : value}</dd>
          </div>
        ))}
      </dl>
    </details>
  }

  const { rows, total } = propertyCosts(property)

  const money = (value: number) => `INR ${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
  return (
    <details className="my-5 rounded-2xl border border-slate-200 bg-white p-5" open>
      <summary className="cursor-pointer font-bold text-slate-800">Price Structure &amp; Estimated Cost</summary>
      <dl className="mt-4 space-y-3 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-2 gap-4"><dt className="text-slate-600">{label}</dt><dd className="text-right font-medium text-slate-800">{value === null ? 'Estimated / To be confirmed at site' : money(value)}</dd></div>
        ))}
        <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 font-bold"><dt>Estimated total · not a confirmed quote</dt><dd className="text-right">{total == null ? 'Incomplete estimate — confirm all charges at site' : money(total)}</dd></div>
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-slate-500">Estimates are supplied for this listing and are not a tax calculation. Confirm the final written quote and applicable charges with the seller before purchase.</p>
    </details>
  )
}
