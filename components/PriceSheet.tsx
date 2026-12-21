'use client'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'

export function usePriceSheet() {
  const [file, setFile] = useState<File>()
  function clear() {
    setFile(undefined)
  }
  async function upload(listing: string) {
    if (!file) return
    try {
      const payload = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1])
        reader.onerror = () => reject(new Error('Cannot read PDF'))
        reader.readAsDataURL(file)
      })
      const { error } = await createClient().rpc('upload_price_sheet', {
        listing,
        payload,
      })
      if (error) throw new Error(error.message)
      clear()
    } catch (e) {
      toast.error(
        'Listing saved without the new PDF. ' +
          (e instanceof Error ? e.message : 'Retry in Edit Property.'),
      )
    }
  }
  const field = (
    <div className="my-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <label className="block text-sm font-semibold">
        Upload Official Price Sheet / Dossier PDF (optional)
        <input
          key={file ? 'chosen' : 'empty'}
          type="file"
          accept="application/pdf,.pdf"
          className="mt-2 block w-full text-sm file:mr-2 file:rounded-lg file:bg-slate-900 file:p-3 file:text-white"
          onChange={(e) => {
            const next = e.target.files?.[0]
            if (!next) return
            if (
              next.size > 3145728 ||
              !next.name.toLowerCase().endsWith('.pdf')
            ) {
              toast.error('Choose a PDF up to 3 MB.')
              e.target.value = ''
              return
            }
            setFile(next)
          }}
        />
      </label>
      {file && (
        <button type="button" className="break-all underline" onClick={clear}>
          Remove selection · {file.name}
        </button>
      )}
      <p className="mt-1 text-xs text-slate-600">
        Up to 3 MB. Use a buyer-safe copy without private contact details. Paid
        buyers also receive the automatic cost summary.
      </p>
    </div>
  )
  return { field, upload, clear }
}
