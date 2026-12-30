declare module 'razorpay' {
  interface RazorpayOptions {
    key_id: string
    key_secret: string
  }

  interface OrderOptions {
    amount: number
    currency: string
    notes?: Record<string, string>
  }

  class Razorpay {
    constructor(options: RazorpayOptions)
    payments: {
      fetchMultipleRefund(
        paymentId: string,
        params: { count: number },
      ): Promise<{
        items: {
          status: string
          payment_id: string
          id: string
          amount: number
        }[]
      }>
      fetch(
        id: string,
      ): Promise<{
        order_id: string
        captured: boolean
        amount_refunded: number
        status: string
        currency: string
        amount: number
      }>
    }
    orders: {
      fetchPayments(
        id: string,
      ): Promise<{ items: { id: string; captured: boolean }[] }>
      fetch(
        id: string,
      ): Promise<{
        notes: Record<string, string>
        currency: string
        amount: number
      }>
      create(options: OrderOptions): Promise<{ id: string; amount: number }>
    }
  }

  export = Razorpay
}

interface Window {
  Razorpay: new (options: {
    key: string
    amount: number
    currency: string
    name: string
    description: string
    order_id: string
    prefill?: {
      name?: string
      email?: string
      contact?: string
    }
    theme?: { color: string }
    handler: (response: {
      razorpay_order_id: string
      razorpay_payment_id: string
      razorpay_signature: string
    }) => void
  }) => { open: () => void }
}
