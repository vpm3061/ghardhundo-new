'use client'
import QRCode from 'react-qr-code'
import { visitShareMessage, type VipPass } from '@/lib/trust'
import { buyerStatus } from '@/lib/buyer-status'
import { SITE_URL } from '@/lib/seo'

export default function DigitalVipPass({ pass }: { pass: VipPass }) {
  const status = buyerStatus(pass.status)
  return <section aria-label="Digital VIP Pass" className="rounded-2xl border border-orange-200 bg-white p-5 shadow-sm">
    <img src="/orenzaa-brand.svg" alt="Orenzaa" width={270} height={64} className="mb-5 h-auto w-40" />
    <h3 className="text-xl font-bold text-slate-900">Digital VIP Site Visit Pass</h3>
    <p className="mt-2 break-all text-lg font-semibold text-orange-700">#{pass.id}</p>
    <p className="mt-3 inline-block rounded-full bg-orange-50 px-3 py-1 text-sm font-medium text-orange-800">{status.label}</p>
    <dl className="my-5 grid gap-3 text-sm">
      {[['Buyer',pass.name],['Masked reference',pass.maskedPhone || 'Reference on file'],['Property',pass.project],['Builder',pass.builder || 'To be confirmed at site'],['Location',pass.location || pass.microMarket || 'To be confirmed at site'],['Requested visit slot',`${pass.urgencyTimeline || 'To be confirmed'} · ${pass.visitDate} (IST)`]].map(([label,value])=><div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="break-words font-medium text-slate-800">{value}</dd></div>)}
    </dl>
    <p className="text-xs text-slate-600">Requested slots are subject to confirmation. Your pass records the request and does not confirm an appointment.</p>
    {pass.verificationCode && <div className="my-5 flex flex-col items-start gap-3 rounded-xl bg-slate-50 p-3">
      <QRCode value={`${SITE_URL}/visits/verify/${pass.verificationCode}`} size={112} title="Verify this Orenzaa pass" />
      <p className="w-full break-all text-xs text-slate-600">Verification code: {pass.verificationCode}</p>
    </div>}
    <p className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900">Zero-Spam Promise: Direct coordination through Orenzaa Verified Expert</p>
    <p className="my-4 text-sm text-slate-600"><strong>Next Step:</strong> {status.next}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <a href={`/api/vip-pass/${encodeURIComponent(pass.id)}/pdf`} className="rounded-xl bg-slate-800 px-3 py-3 text-center text-sm font-semibold text-white">Download VIP Pass (PDF)</a>
      <a href={`https://wa.me/?text=${encodeURIComponent(visitShareMessage(pass))}`} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-green-700 px-3 py-3 text-center text-sm font-semibold text-white">Share Visit Pass on WhatsApp</a>
    </div>
  </section>
}
