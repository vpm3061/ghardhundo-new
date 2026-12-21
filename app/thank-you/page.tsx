import { estimate, disclaimer } from '@/lib/dossier'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { propertyPath } from '@/lib/property-sharing'
import Link from 'next/link'
import Emi from './Emi'
export default async function Thanks({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; lead?: string }>
}) {
  const { id, lead } = await searchParams
  const { data: receipt } = lead
    ? await (
        await createClient()
      ).rpc('marketplace', {
        op: 'receipt',
        b: { id: lead, ticket: (await cookies()).get('orz_request')?.value },
      })
    : { data: null }
  const { data } = await (await createClient())
    .from('properties')
    .select('*')
    .eq('is_active', true)
  const p = data?.find((x) => x.id === id)
  const similar = (data || [])
    .filter((x) => x.id !== id && (!p || x.listing_intent === p.listing_intent))
    .sort((a, b) => Number(b.city === p?.city) - Number(a.city === p?.city))
    .slice(0, 4)
  return (
    <main className="mx-auto max-w-2xl space-y-5 p-6">
      <h1 className="text-3xl font-bold">Thank you for your enquiry</h1>
      <p>
        We received your request. Our team will contact you about the next
        steps.
      </p>
      {receipt && (
        <section className="space-y-3 rounded-2xl border bg-white p-5">
          <h2 className="text-xl font-bold">
            Orenzaa Verified Priority Dossier
          </h2>
          <strong>{receipt.title}</strong>
          {estimate(receipt).rows.map(([label, value]) => (
            <div key={label} className="border-b py-2">
              <p className="text-sm text-slate-600">{label}</p>
              <p className="font-semibold">{value}</p>
            </div>
          ))}
          <p className="text-sm">
            Rates vary by location, property type and completion status.{' '}
            {disclaimer}
          </p>
          <a
            className="block rounded-xl bg-slate-900 p-3 text-center text-white"
            href={'/brochure/' + lead}
          >
            Download Priority Dossier (PDF)
          </a>
          {receipt.official && (
            <a
              className="block rounded-xl border p-3 text-center"
              href={'/brochure/' + lead + '?file=official'}
            >
              Download Official Price Sheet (PDF)
            </a>
          )}
        </section>
      )}
      {p && (
        <>
          <h2 className="font-bold">{p.title}</h2>

          {p.listing_intent === 'rent' ? (
            <p>
              Monthly rent ₹{p.monthly_rent?.toLocaleString('en-IN')} · Deposit{' '}
              {p.security_deposit_amount ?? 'to be confirmed'}
            </p>
          ) : (
            <Emi
              summaryShown={!!receipt}
              price={receipt?.base ?? p.price_min}
              charges={[
                p.gst_estimate,
                p.stamp_duty_estimate,
                p.maintenance_estimate,
                p.legal_fees_estimate,
                p.government_charges_estimate,
                p.other_charges_estimate,
              ]}
            />
          )}
        </>
      )}
      <h2 className="font-bold">
        {p ? 'Similar properties' : 'Explore properties'}
      </h2>
      {similar.map((x) => (
        <Link
          className="block rounded-xl border p-4"
          key={x.id}
          href={propertyPath(x.id, x.title)}
        >
          {x.title}
        </Link>
      ))}
      <div className="grid gap-3">
        <Link className="underline" href="/requirement">
          Post Property Requirement
        </Link>
        <Link className="underline" href="/agreement">
          Online E-Stamp Rent Agreement @ ₹799
        </Link>
      </div>
      <Link href="/properties">Browse all listings</Link>
    </main>
  )
}
