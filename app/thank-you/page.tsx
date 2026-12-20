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
        <p>
          Reviewed cost including additional charges ₹
          {(Number(receipt.base) + Number(receipt.charges)).toLocaleString(
            'en-IN',
          )}
        </p>
      )}
      {p && (
        <>
          <h2 className="font-bold">{p.title}</h2>
          {receipt && (
            <a
              className="inline-block rounded-xl bg-orange-600 p-3 text-white"
              href={'/brochure/' + lead}
            >
              Download Priority Dossier (PDF)
            </a>
          )}
          {p.listing_intent === 'rent' ? (
            <p>
              Monthly rent ₹{p.monthly_rent?.toLocaleString('en-IN')} · Deposit{' '}
              {p.security_deposit_amount ?? 'to be confirmed'}
            </p>
          ) : (
            <Emi
              price={p.price_min}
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
