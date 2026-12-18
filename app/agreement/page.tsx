import {Checkout} from '@/components/Market'
import Link from 'next/link'
export default function Page(){return <main className="mx-auto max-w-xl space-y-5 p-8"><h1 className="text-2xl font-bold">Online E-Stamp Rent Agreement @ ₹799</h1><p>Order assistance with preparing a rental agreement. Our team will coordinate the tenancy details, applicable stamp duty and delivery with you. This order does not issue a government stamp automatically.</p><Checkout product="agreement" label="Order Rent Agreement · ₹799"/><Link className="block underline" href="/profile">View my orders</Link></main>}
