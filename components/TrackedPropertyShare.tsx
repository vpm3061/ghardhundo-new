'use client'
import { useState } from 'react'
import toast from 'react-hot-toast'
export default function TrackedPropertyShare({
  promo,
  catalogue = false,
  imageUrl,
}: {
  promo: string
  catalogue?: boolean
  imageUrl?: string
}) {
  const [fallback, setFallback] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(promo)
      setFallback(false)
      toast.success(
        catalogue ? 'Full catalogue copied.' : 'Promo text and link copied.',
      )
    } catch {
      setFallback(true)
    }
  }
  const tracked = encodeURIComponent(
    promo.match(/https?:\/\/[^\s]+\?ref=[^\s]+/i)?.[0] || '',
  )
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {imageUrl && (
          <a
            href={imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            download
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
          >
            Save Image
          </a>
        )}
        <a
          target="_blank"
          rel="noopener noreferrer"
          href={'https://wa.me/?text=' + encodeURIComponent(promo)}
          className="rounded-xl border border-emerald-700 bg-emerald-700 px-3 py-2 text-sm font-semibold text-white"
        >
          {catalogue ? 'Share Full Catalogue on WhatsApp' : 'Share on WhatsApp'}
        </a>
        <button
          onClick={() => void copy()}
          className="rounded-xl border border-orange-200 px-3 py-2 text-sm font-semibold text-orange-800"
        >
          {catalogue ? 'Copy Full Catalogue' : 'Copy Promo Text & Link'}
        </button>
        {tracked && (
          <>
            <a
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-blue-800 p-3 text-white"
              href={
                'https://www.linkedin.com/sharing/share-offsite/?url=' + tracked
              }
            >
              LinkedIn
            </a>
            <a
              className="rounded-xl bg-blue-600 p-3 text-white"
              target="_blank"
              rel="noopener noreferrer"
              href={'https://www.facebook.com/sharer/sharer.php?u=' + tracked}
            >
              Facebook
            </a>
            <button
              className="rounded-xl border p-3"
              onClick={() =>
                navigator.share
                  ? navigator.share({ text: promo }).catch(() => {})
                  : void copy()
              }
            >
              Instagram · Share or copy
            </button>
          </>
        )}
      </div>
      {imageUrl && (
        <p className="text-xs text-slate-500">
          Save or open the photo, then attach it in WhatsApp with your message.
        </p>
      )}
      {fallback && (
        <label className="block text-xs text-slate-600">
          Clipboard is unavailable. Select and copy this message:
          <textarea
            readOnly
            value={promo}
            onFocus={(e) => e.target.select()}
            className="mt-2 h-48 w-full rounded-lg border p-3"
          />
        </label>
      )}
    </div>
  )
}
