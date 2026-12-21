import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'
import Razorpay from 'razorpay'
import { createHmac, randomUUID } from 'node:crypto'
export async function POST(req: Request) {
  let verifying = false
  try {
    if (req.headers.get('origin') !== new URL(req.url).origin)
      return Response.json(
        { error: 'Refresh the page and try again.' },
        { status: 403 },
      )
    const b = await req.json(),
      db = await createClient()
    const jar = await cookies()
    const ticket =
      jar.get('orz_request')?.value ||
      randomUUID() + randomUUID().replaceAll('-', '').slice(0, 28)
    if (['contact', 'answers', 'progress'].includes(b.action)) {
      const { data, error } = await db.rpc('edit_callback', {
        b: { ...b, ticket },
      })
      if (error) return Response.json({ error: error.message }, { status: 400 })
      return Response.json({ ok: true, data })
    }
    if (['capture', 'qualify', 'skip'].includes(b.action)) {
      const { data, error } = await db.rpc('marketplace', {
        op: b.action,
        b: { ...b, ticket, token: jar.get('orenzaa_attribution')?.value },
      })
      if (error) return Response.json({ error: error.message }, { status: 400 })
      if (b.action === 'capture')
        jar.set('orz_request', ticket, {
          httpOnly: true,
          secure: new URL(req.url).protocol === 'https:',
          sameSite: 'lax',
          path: '/',
          maxAge: 90 * 86400,
        })
      return Response.json({ ok: true, data })
    }
    const {
      data: { user },
    } = await db.auth.getUser()
    const dossier = b.product === 'dossier'
    if (!user && !dossier)
      return Response.json({ error: 'Sign in to continue' }, { status: 401 })
    verifying = b.action !== 'order'
    const key = process.env.RAZORPAY_KEY_ID?.trim(),
      secret = process.env.RAZORPAY_KEY_SECRET?.trim()
    if (!key || !secret || !process.env.MARKET_SIGNING_KEY) throw Error()
    const api = new Razorpay({ key_id: key, key_secret: secret })
    if (b.action === 'order') {
      const amount = dossier
        ? 99
        : b.product === 'boost'
          ? 299
          : b.product === 'agreement'
            ? 799
            : b.product === 'recharge'
              ? Number(b.amount)
              : 0
      if (b.product === 'recharge' && ![1000, 2500, 5000].includes(amount))
        throw Error()
      if (!Number.isInteger(amount) || amount < 1 || amount > 100000)
        return Response.json(
          { error: 'Enter a whole amount between ₹1 and ₹1,00,000.' },
          { status: 400 },
        )
      const { data: blocked, error } = await db.rpc('marketplace', {
        op: 'blocked',
      })
      if (error || blocked) throw Error()
      if (b.product === 'boost') {
        const { data } = await db
          .from('properties')
          .select('id')
          .eq('id', b.id)
          .eq('created_by', user?.id)
          .single()
        if (!data) throw Error()
      }
      const payload = {
        id: b.id,
        ticket,
        secret: process.env.MARKET_SIGNING_KEY.trim(),
      }
      if (dossier) {
        const lock = await db.rpc('marketplace', { op: 'reserve', b: payload })
        if (lock.error) throw Error()
        if (lock.data?.order)
          return Response.json({
            key,
            order_id: lock.data.order,
            amount: 9900,
            currency: 'INR',
          })
      }
      const order = await api.orders
        .create({
          amount: amount * 100,
          currency: 'INR',
          notes: {
            uid: user?.id || 'guest',
            product: b.product,
            property: b.id || '',
          },
        })
        .catch(async (err) => {
          if (dossier) await db.rpc('marketplace', { op: 'cancel', b: payload })
          throw err
        })
      if (dossier) {
        const bind = await db.rpc('marketplace', {
          op: 'bind',
          b: { ...payload, order: order.id },
        })
        if (bind.error) throw Error()
      }
      return Response.json({
        key,
        order_id: order.id,
        amount: order.amount,
        currency: 'INR',
      })
    }
    const {
      razorpay_order_id: id,
      razorpay_payment_id: payment,
      razorpay_signature: sig,
    } = b
    if (
      createHmac('sha256', secret)
        .update(id + '|' + payment)
        .digest('hex') !== sig
    )
      throw Error()
    const [o, p] = await Promise.all([
      api.orders.fetch(id),
      api.payments.fetch(payment),
    ])
    if (
      o.notes?.product !== b.product ||
      (dossier
        ? o.notes.property !== b.id || Number(o.amount) !== 9900
        : o.notes.uid !== user?.id) ||
      p.order_id !== id ||
      p.status !== 'captured' ||
      p.currency !== 'INR' ||
      Number(o.amount) !== Number(p.amount)
    )
      throw Error()
    const { error } = await db.rpc('marketplace', {
      op: dossier ? 'paid' : 'payment',
      b: {
        payment,
        order: id,
        id: o.notes.property || null,
        product: o.notes.product,
        amount: Number(p.amount) / 100,
        secret: process.env.MARKET_SIGNING_KEY.trim(),
      },
    })
    if (error) throw Error()
    return Response.json({ ok: true })
  } catch (error) {
    const status = (error as { statusCode?: number })?.statusCode
    console.error(
      'Razorpay checkout',
      verifying ? 'verification' : 'order',
      status === 401 ? 'authentication failed' : status || 'unavailable',
    )
    return Response.json(
      {
        error: verifying
          ? 'Payment verification is pending. Keep your payment reference and do not pay again.'
          : 'Checkout could not start. No payment was taken by this attempt. Please try later.',
      },
      { status: 503 },
    )
  }
}
