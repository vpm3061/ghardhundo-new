'use client'
import { useEffect, useId, useRef } from 'react'
import LeadForm from '@/components/LeadForm'

export default function VisitBookingModal({ propertyId, propertyTitle, userId }: { propertyId: string; propertyTitle: string; userId: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    try { if (new URLSearchParams(location.search).get('callback')==='1') dialog.current?.showModal() } catch {}
  }, [propertyId])
  function open() {
    dialog.current?.showModal()
  }
  return <>
    <button onClick={open} className="fixed bottom-20 inset-x-4 z-30 md:static md:mb-4 md:w-full shadow-lg rounded-xl bg-orange-500 px-4 py-3.5 text-sm font-bold text-white hover:bg-orange-600">Get Price Sheet & Callback</button>
    <dialog ref={dialog} aria-labelledby={titleId} className="fixed inset-0 m-auto max-h-[94dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl bg-white p-0 shadow-xl backdrop:bg-black/50">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-2">
        <h2 id={titleId} className="font-bold text-slate-800">Get Price Sheet & Callback</h2>
        <button type="button" autoFocus aria-label="Close booking" onClick={() => dialog.current?.close()} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">Close</button>
      </div>
      <div className="p-4"><LeadForm propertyId={propertyId} propertyTitle={propertyTitle} userId={userId} /></div>
    </dialog>
  </>
}
