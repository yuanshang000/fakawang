import { Hono } from 'hono'
import type { Env, Locale } from '../lib/core'
import { apiError, clientIp, ok, okPage, parsePagination, translate } from '../lib/core'
import { allow, guestCredentials, requireRateLimit, requireTurnstile } from '../lib/auth'
import {
  buildOrderDetail,
  computeAllowedChannels,
  createGuestOrder,
  findGuestOrder,
  loadFulfillment,
  previewGuestOrder,
  serializeOrder,
  loadOrderItems,
  type OrderRow,
} from '../lib/orders'
import {
  capturePayment,
  createPaymentForOrder,
  findChannel,
  getLatestPendingPayment,
  serializePaymentResult,
  syncOrderPerpayPayments,
  type PaymentRow,
} from '../lib/payments'

export const guestRoutes = new Hono<{ Bindings: Env }>()

type GuestCtx = { Bindings: Env }

async function requireGuest(c: any): Promise<{ email: string; passwordHash: string }> {
  const creds = await guestCredentials(c, c.env)
  if (!creds) throw apiError(401, 'error.guest_order_not_found')
  return creds
}

guestRoutes.post('/orders/preview', async (c) => {
  const body = await c.req.json().catch(() => ({}))
  await requireRateLimit(c, c.env.DB, `preview:${clientIp(c) || 'anon'}`, 120, 60)
  const data = await previewGuestOrder(c.env, body)
  return ok(c, data)
})

guestRoutes.post('/orders', async (c) => {
  const body = await c.req.json().catch(() => ({}))
  await requireRateLimit(c, c.env.DB, `order:${clientIp(c) || 'anon'}`, 30, 60)
  await requireTurnstile(c, body, 'guest_create_order')
  const order = await createGuestOrder(c.env, c, body)
  const detail = await buildOrderDetail(c.env, order)
  return ok(c, detail)
})

guestRoutes.post('/orders/create-and-pay', async (c) => {
  const body = await c.req.json().catch(() => ({}))
  await requireRateLimit(c, c.env.DB, `order:${clientIp(c) || 'anon'}`, 30, 60)
  await requireTurnstile(c, body, 'guest_create_order')
  const order = await createGuestOrder(c.env, c, body)
  const detail = await buildOrderDetail(c.env, order)
  const channelId = Number(body?.channel_id || 0)
  if (Number.isInteger(channelId) && channelId > 0) {
    const channel = await findChannel(c.env, channelId)
    if (!channel || Number(channel.is_active) !== 1) throw apiError(404, 'error.payment_channel_not_found')
    const items = await loadOrderItems(c.env, order.id)
    const allowed = await computeAllowedChannels(c.env, items)
    if (allowed.length > 0 && !allowed.includes(channelId)) throw apiError(404, 'error.payment_channel_not_found')
    const payment = await createPaymentForOrder(c.env, c, order, channel, 'guest')
    return ok(c, { ...detail, payment: serializePaymentResult(payment, channel.name, channel) })
  }
  return ok(c, detail)
})

guestRoutes.get('/orders', async (c) => {
  const creds = await requireGuest(c)
  await requireRateLimit(c, c.env.DB, `guestlist:${clientIp(c) || creds.email}`, 60, 60)
  await requireTurnstile(
    c,
    { captcha_payload: { turnstile_token: String(c.req.query('captcha_token') || '').trim() } },
    'guest_order_lookup',
  )
  const { page, pageSize, offset } = parsePagination(c)
  const orderNo = (c.req.query('order_no') || '').trim()
  const { items, total } = await listGuestOrdersSafe(c.env, creds, { orderNo, page, pageSize, offset })
  return okPage(c, items, page, pageSize, total)
})

guestRoutes.get('/orders/:order_no', async (c) => {
  const creds = await requireGuest(c)
  let order = await findGuestOrder(c.env, c.req.param('order_no'), creds)
  if (!order) throw apiError(404, 'error.guest_order_not_found')
  // PerPay：订单已过期但买家可能刚刚扫码付款。只按这个订单自己的支付记录查单（不按金额匹配，
  // 不会把同金额的其它待支付订单混淆进来），确认到账后自动补发货；按订单节流，避免每次轮询都请求 PerPay。
  if (order.status === 'expired' && (await allow(c.env.DB, `perpaysync:${order.id}`, 2, 5))) {
    if (await syncOrderPerpayPayments(c.env, order)) {
      const fresh = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(order.id).first<OrderRow>()
      if (fresh) order = fresh
    }
  }
  return ok(c, await buildOrderDetail(c.env, order))
})

guestRoutes.get('/orders/:order_no/fulfillment/download', async (c) => {
  const creds = await requireGuest(c)
  const order = await findGuestOrder(c.env, c.req.param('order_no'), creds)
  if (!order) throw apiError(404, 'error.guest_order_not_found')
  const fulfillment = await loadFulfillment(c.env, order.id)
  if (!fulfillment || fulfillment.status !== 'delivered' || !String(fulfillment.payload || '').trim()) {
    throw apiError(400, 'error.fulfillment_not_delivered')
  }
  return new Response(String(fulfillment.payload || ''), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${order.order_no}-fulfillment.txt"`,
      'Cache-Control': 'no-store',
    },
  })
})

async function listGuestOrdersSafe(
  env: Env,
  creds: { email: string; passwordHash: string },
  opts: { orderNo?: string; page: number; pageSize: number; offset: number },
) {
  const { listGuestOrders } = await import('../lib/orders')
  return await listGuestOrders(env, creds, opts)
}

guestRoutes.post('/payments', async (c) => {
  const creds = await requireGuest(c)
  await requireRateLimit(c, c.env.DB, `pay:${clientIp(c) || creds.email}`, 30, 60)
  const body = await c.req.json().catch(() => ({}))
  const orderNo = String(body?.order_no || '').trim()
  const channelId = Number(body?.channel_id || 0)
  if (!orderNo) throw apiError(400, 'error.invalid_params')
  if (!Number.isInteger(channelId) || channelId <= 0) throw apiError(400, 'error.invalid_params')
  const order = await findGuestOrder(c.env, orderNo, creds)
  if (!order) throw apiError(404, 'error.guest_order_not_found')
  const channel = await findChannel(c.env, channelId)
  if (!channel || Number(channel.is_active) !== 1) throw apiError(404, 'error.payment_channel_not_found')
  const items = await loadOrderItems(c.env, order.id)
  const allowed = await computeAllowedChannels(c.env, items)
  if (allowed.length > 0 && !allowed.includes(channelId)) throw apiError(404, 'error.payment_channel_not_found')
  const payment = await createPaymentForOrder(c.env, c, order, channel, 'guest')
  return ok(c, serializePaymentResult(payment, channel.name, channel))
})

guestRoutes.get('/payments/latest', async (c) => {
  const creds = await requireGuest(c)
  const orderNo = String(c.req.query('order_no') || '').trim()
  if (!orderNo) throw apiError(400, 'error.invalid_params')
  const order = await findGuestOrder(c.env, orderNo, creds)
  if (!order) throw apiError(404, 'error.guest_order_not_found')
  const payment = await getLatestPendingPayment(c.env, order.id)
  if (!payment) throw apiError(404, 'error.payment_not_found')
  const channel = await findChannel(c.env, payment.channel_id)
  return ok(c, serializePaymentResult(payment, channel?.name || '', channel))
})

guestRoutes.post('/payments/:id/capture', async (c) => {
  const creds = await requireGuest(c)
  const paymentId = Number(c.req.param('id') || 0)
  if (!Number.isInteger(paymentId) || paymentId <= 0) throw apiError(400, 'error.invalid_params')
  const payment = await c.env.DB.prepare('SELECT * FROM payments WHERE id = ?').bind(paymentId).first<PaymentRow>()
  if (!payment) throw apiError(404, 'error.payment_not_found')
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ? AND guest_email = ? AND guest_password_hash = ?')
    .bind(payment.order_id, creds.email, creds.passwordHash)
    .first<OrderRow>()
  if (!order) throw apiError(404, 'error.payment_not_found')
  try {
    await capturePayment(c.env, payment)
  } catch (err) {
    if (err instanceof Error && 'statusCode' in err) throw err
    throw apiError(400, 'error.payment_verify_failed')
  }
  const fresh = await c.env.DB.prepare('SELECT * FROM payments WHERE id = ?').bind(paymentId).first<PaymentRow>()
  const channel = await findChannel(c.env, payment.channel_id)
  return ok(c, serializePaymentResult(fresh || payment, channel?.name || '', channel))
})

export function guestAuthError(c: { get: (k: string) => any }, locale: Locale): string {
  return translate('error.guest_order_not_found', locale)
}
