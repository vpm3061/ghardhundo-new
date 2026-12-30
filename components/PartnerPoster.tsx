'use client'
import { useRef, useState } from 'react'
import QRCode from 'react-qr-code'
import { propertyPath } from '@/lib/property-sharing'
import type { Property } from '@/lib/supabase/types'

async function loadImage(url: string) {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = url
  await img.decode()
  return img
}
export default function PartnerPoster({
  p,
  partner,
  name,
  price,
}: {
  p: Property
  partner: string
  name: string
  price: string
}) {
  const qr = useRef<HTMLDivElement>(null)
  const [busy, lock] = useState(false),
    [message, set] = useState('')
  const link =
    'https://www.orenzaa.com' +
    propertyPath(p.id, p.title) +
    '?ref=' +
    encodeURIComponent(partner)
  async function save(status: boolean) {
    lock(true)
    set('')
    try {
      const c = document.createElement('canvas')
      c.width = 1080
      c.height = status ? 1920 : 1350
      const ctx = c.getContext('2d')!
      const photo = p.photos?.[0]
      const h = c.height - 730
      ctx.fillStyle = '#0f172a'
      ctx.fillRect(0, 0, c.width, c.height)
      function line(
        text: string,
        y: number,
        size: number,
        width = 970,
        colour = '#fff',
      ) {
        ctx.fillStyle = colour
        ctx.font = 'bold ' + size + 'px Arial'
        ctx.fillText(text, 55, y, width)
      }
      line('ORENZAA', 78, 50, 500, '#fdba74')
      if (photo) {
        const image = await loadImage(photo)
        const scale = Math.min(1080 / image.width, h / image.height)
        const w = image.width * scale,
          ih = image.height * scale
        ctx.drawImage(image, (1080 - w) / 2, 115 + (h - ih) / 2, w, ih)
        line(
          p.photo_metadata?.[photo]?.is_actual_photo
            ? 'Actual Site Photo'
            : 'Illustrative Render',
          h + 162,
          27,
          900,
          '#cbd5e1',
        )
      }
      line(p.title, h + 235, 50)
      line([p.locality, p.city].filter(Boolean).join(', '), h + 298, 36)
      line(price, h + 385, 65, 680, '#fbbf24')
      line('RERA: ' + (p.rera_number || 'To be confirmed'), h + 447, 30, 670)
      line('Shared by ' + name, h + 532, 32, 650)
      line('Partner ID: ' + partner, h + 582, 28, 640, '#cbd5e1')
      const svg = qr.current!.querySelector('svg')!
      const code = await loadImage(
        'data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(new XMLSerializer().serializeToString(svg)),
      )
      ctx.fillStyle = '#fff'
      ctx.fillRect(750, h + 330, 275, 275)
      ctx.drawImage(code, 772, h + 352, 231, 231)
      line('Scan to explore on orenzaa.com', h + 675, 34, 945, '#fdba74')
      const a = document.createElement('a')
      a.download = 'Orenzaa-' + p.id + (status ? '-status' : '-poster') + '.jpg'
      a.href = c.toDataURL('image/jpeg', 0.93)
      a.click()
      set('Image prepared. Attach it to your post or status.')
    } catch {
      set('Unable to create the poster. You can still share the listing link.')
    } finally {
      lock(false)
    }
  }
  return (
    <div className="space-y-2">
      <div hidden ref={qr}>
        <QRCode value={link} size={462} />
      </div>
      <div className="flex flex-wrap gap-2">
        {[false, true].map((status) => (
          <button
            key={String(status)}
            className="rounded-xl border px-3 py-2 text-sm font-semibold"
            disabled={busy}
            onClick={() => save(status)}
          >
            {status ? 'Save Status · 9:16' : 'Save Poster · 4:5'}
          </button>
        ))}
      </div>
      <p role="status" className="text-xs">
        {message}
      </p>
    </div>
  )
}
