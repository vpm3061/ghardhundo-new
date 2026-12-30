import { createClient } from '@/lib/supabase/server'
import { createHmac, timingSafeEqual } from 'node:crypto'
import Razorpay from 'razorpay'

export async function POST(req: Request) {
  const signature = req.headers.get('x-razorpay-signature')
  const raw = await req.text()
  const db = await createClient()
  const secret = process.env.MARKET_SIGNING_KEY?.trim()
  if (!secret) return new Response(null, { status: 503 })
  try {
    let payment: string
    let refund
    if (signature) {
      const key = process.env.RAZORPAY_WEBHOOK_SECRET?.trim()
      if (
        !key ||
        !/^[a-f0-9]{64}$/.test(signature) ||
        !timingSafeEqual(
          Buffer.from(signature, 'hex'),
          createHmac('sha256', key).update(raw).digest(),
        )
      )
        return new Response(null, { status: 403 })
      const event = JSON.parse(raw)
      if (!['payment.captured', 'refund.processed'].includes(event.event))
        return new Response(null, { status: 204 })
      refund =
        event.event === 'refund.processed' ? event.payload.refund.entity : null
      payment = refund ? refund.payment_id : event.payload.payment.entity.id
    } else {
      if (req.headers.get('origin') !== new URL(req.url).origin)
        return new Response(null, { status: 403 })
      const check = await db.rpc('marketplace', { op: 'roles' })
      if (!check.data?.admin) return new Response(null, { status: 403 })
      payment = JSON.parse(raw).payment
    }
    const api = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID?.trim() || '',
      key_secret: process.env.RAZORPAY_KEY_SECRET?.trim() || '',
    })
    if (!signature && /^order_[a-zA-Z0-9]+$/.test(payment)) {
      const payments = await api.orders.fetchPayments(payment)
      payment = payments.items.find((p) => p.captured)?.id || ''
    }
    if (!/^pay_[a-zA-Z0-9]+$/.test(payment)) throw Error()
    const p = await api.payments.fetch(payment)
    if (!p.order_id || !p.captured || p.currency !== 'INR') throw Error()
    const order = await api.orders.fetch(p.order_id)
    const product = order.notes?.product,
      amount = Number(p.amount) / 100
    if (
      !product ||
      !order.notes?.uid ||
      order.currency !== 'INR' ||
      Number(order.amount) !== Number(p.amount) ||
      (product === 'dossier' && amount !== 99)
    )
      throw Error()
    const result = await db.rpc('marketplace', {
      op: product === 'dossier' ? 'paid' : 'payment',
      b: {
        secret,
        order: p.order_id,
        payment,
        id: order.notes.property || null,
        product,
        amount,
        payer: order.notes.uid,
      },
    })
    if (result.error) throw Error()
    if (refund || Number(p.amount_refunded) > 0) {
      const refunds = refund
        ? [refund]
        : (await api.payments.fetchMultipleRefund(payment, { count: 100 }))
            .items
      for (const f of refunds) {
        if (
          f.status !== 'processed' ||
          f.payment_id !== payment ||
          !f.id ||
          !(Number(f.amount) > 0)
        )
          continue
        const logged = await db.rpc('marketplace', {
          op: 'refund',
          b: {
            secret,
            payment,
            reference: f.id,
            amount: Number(f.amount) / 100,
          },
        })
        if (logged.error) throw Error()
      }
    }
    return Response.json({ ok: true })
  } catch {
    return Response.json({ ok: false }, { status: 502 })
  }
}
