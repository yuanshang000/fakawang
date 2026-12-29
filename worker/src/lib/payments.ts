import type { Context } from 'hono'
import type { Env } from './core'
import {
  addMinutesIso,
  apiError,
  b64urlDecode,
  b64urlEncodeBytes,
  fmtMoney,
  genPaymentNo,
  isExpired,
  jsonParse,
  jsonStringify,
  nowIso,
  toCents,
} from './core'
import { hmacSha256Hex, md5Hex, sha256Hex } from './crypto'
import { expireOrder, fulfillOrder, orderExpireMinutes, settleExpiredOrderPayment, type OrderRow } from './orders'

export interface PaymentRow {
  id: number
  payment_no: string
  order_id: number
  order_no: string
  channel_id: number
  provider_type: string
  channel_type: string
  interaction_mode: string
  amount: number
  fee_amount: number
  currency: string
  status: string
  provider_ref: string
  gateway_order_no: string
  provider_payload_json: string
  pay_url: string
  qr_code: string
  wallet_address: string
  chain_amount: string
  chain: string
  token_id: string
  created_at: string
  updated_at: string
  paid_at: string | null
  expires_at: string | null
  callback_at: string | null
}

export interface ChannelRow {
  id: number
  name: string
  icon: string
  provider_type: string
  channel_type: string
  interaction_mode: string
  fee_rate: string
  fixed_fee: number
  min_amount: number
  max_amount: number
  hide_amount_out_range: number
  config_json: string
  is_active: number
  sort_order: number
}

export function manualPaymentContent(configJson: string | null | undefined): { instruction: string; qrImage: string } {
  const cfg = jsonParse<Record<string, any>>(configJson || '', {})
  const rawInstruction = cfg?.remark ?? cfg?.instruction ?? ''
  const instruction = String(rawInstruction || '').trim().slice(0, 2000)
  const rawQr = String(cfg?.qr_image ?? cfg?.qr_code_image ?? '').trim()
  // 仅接受站内 /uploads 相对路径或 http(s) 绝对地址，避免把异常协议渲染到 <img>。
  const qrImage = rawQr.length <= 2048 && /^(https?:\/\/|\/(?!\/))/i.test(rawQr) ? rawQr : ''
  return { instruction, qrImage }
}

export function serializePaymentResult(
  row: PaymentRow,
  channelName = '',
  channel?: Pick<ChannelRow, 'config_json'> | null,
): Record<string, any> {
  // PerPay 会在原价上加几分钱区分订单，收银台要求支付的正是 payable_amount_cents。
  // 展示时必须用它，否则用户在本站看到的金额与扫码页面对不上。
  const providerType = String(row.provider_type || '').toLowerCase()
  const perpayPayload = providerType === 'perpay' ? jsonParse<Record<string, any>>(row.provider_payload_json, {}) : {}
  const storedPayable = Number(perpayPayload?.payable_amount_cents)
  const payableCents = Number.isSafeInteger(storedPayable) && storedPayable > 0 ? storedPayable : row.amount
  const manual = providerType === 'manual' ? manualPaymentContent(channel?.config_json) : null
  return {
    payment_id: row.id,
    id: row.id,
    payment_no: row.payment_no,
    order_no: row.order_no,
    channel_id: row.channel_id,
    channel_name: channelName,
    provider_type: row.provider_type,
    channel_type: row.channel_type,
    interaction_mode: row.interaction_mode || 'redirect',
    status: row.status,
    amount: fmtMoney(row.amount),
    payable_amount: fmtMoney(payableCents),
    online_pay_amount: fmtMoney(payableCents),
    wallet_paid_amount: '0.00',
    fee_amount: fmtMoney(row.fee_amount),
    currency: row.currency,
    pay_url: row.pay_url || '',
    qr_code: row.qr_code || '',
    wallet_address: row.wallet_address || '',
    chain_amount: row.chain_amount || '',
    chain: row.chain || '',
    token_id: row.token_id || '',
    expires_at: row.expires_at || null,
    created_at: row.created_at,
    ...(manual ? { manual_instruction: manual.instruction, manual_qr_image: manual.qrImage } : {}),
  }
}

function siteOrigin(env: Env, c: Context): string {
  if (env.SITE_URL) return env.SITE_URL.replace(/\/+$/, '')
  try {
    return new URL(c.req.url).origin
  } catch {
    return ''
  }
}

function redirectInteractionMode(channel: ChannelRow): string {
  const t = String(channel.channel_type || '').toLowerCase()
  return channel.interaction_mode || (t === 'paypal' ? 'redirect' : 'redirect')
}

// ---------- epay (v1, MD5) ----------

function epaySignContent(params: Record<string, string>): string {
  return Object.keys(params)
    .filter((k) => k !== 'sign' && k !== 'sign_type' && String(params[k] ?? '') !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&')
}

async function createEpayPayment(
  env: Env,
  c: Context,
  channel: ChannelRow,
  order: OrderRow,
  payableCents: number,
): Promise<{ payUrl: string; qrCode: string; payload: Record<string, any> }> {
  const cfg = jsonParse<Record<string, any>>(channel.config_json, {})
  const gatewayUrl = String(cfg.gateway_url || '').trim().replace(/\/+$/, '')
  const merchantId = String(cfg.merchant_id || '').trim()
  const merchantKey = String(cfg.merchant_key || '').trim()
  if (!gatewayUrl || !merchantId || !merchantKey) throw apiError(400, 'error.payment_create_failed')

  const payType = String(channel.channel_type || 'alipay').trim() || 'alipay'
  const origin = siteOrigin(env, c)
  const params: Record<string, string> = {
    pid: merchantId,
    type: payType,
    out_trade_no: order.order_no,
    notify_url: String(cfg.notify_url || `${origin}/api/v1/payments/notify/epay`),
    return_url: String(cfg.return_url || `${origin}/pay?guest=1&order_no=${encodeURIComponent(order.order_no)}&epay_return=1`),
    name: String(cfg.subject || `订单 ${order.order_no}`),
    money: fmtMoney(payableCents),
  }
  params.sign = md5Hex(epaySignContent(params) + merchantKey)
  params.sign_type = String(cfg.sign_type || 'MD5')
  const query = Object.keys(params)
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
    .join('&')
  const payUrl = `${gatewayUrl}/submit.php?${query}`
  return {
    payUrl,
    qrCode: channel.interaction_mode === 'qr' ? payUrl : '',
    payload: { gateway: 'epay', out_trade_no: order.order_no, money: fmtMoney(payableCents) },
  }
}

// ---------- epusdt (GMPay) ----------

function epusdtFormatValue(v: unknown): string {
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v)
  if (v === null || v === undefined) return ''
  return String(v)
}

async function epusdtSign(params: Record<string, unknown>, secretKey: string): Promise<string> {
  const content = Object.keys(params)
    .filter((k) => k !== 'signature' && String(epusdtFormatValue(params[k])).trim() !== '')
    .sort()
    .map((k) => `${k}=${epusdtFormatValue(params[k])}`)
    .join('&')
  const { hmacSha256Hex: hmac } = await import('./crypto')
  return (await hmac(secretKey, content)).toLowerCase()
}

async function createEpusdtPayment(
  env: Env,
  c: Context,
  channel: ChannelRow,
  order: OrderRow,
  payment: PaymentRow,
  payableCents: number,
): Promise<{ payUrl: string; qrCode: string; payload: Record<string, any>; providerRef: string }> {
  const cfg = jsonParse<Record<string, any>>(channel.config_json, {})
  const gatewayUrl = String(cfg.gateway_url || '').trim().replace(/\/+$/, '')
  const pid = String(cfg.pid || '').trim()
  const secretKey = String(cfg.secret_key || '').trim()
  if (!gatewayUrl || !pid || !secretKey) throw apiError(400, 'error.payment_create_failed')
  const origin = siteOrigin(env, c)
  const orderMode = String(cfg.order_mode || 'transaction').toLowerCase()

  const body: Record<string, unknown> = {
    pid,
    order_id: payment.payment_no,
    currency: String(cfg.currency || 'cny'),
    amount: Number((payableCents / 100).toFixed(2)),
    notify_url: String(cfg.notify_url || `${origin}/api/v1/payments/notify/epusdt`),
    redirect_url: String(cfg.return_url || `${origin}/pay?guest=1&order_no=${encodeURIComponent(order.order_no)}&epusdt_return=1`),
    name: String(cfg.subject || `订单 ${order.order_no}`),
  }
  if (orderMode !== 'cashier') {
    body.token = String(cfg.token || '')
    body.network = String(cfg.network || '')
  }
  if (cfg.payment_type) body.payment_type = String(cfg.payment_type)
  const bodyForSign = { ...body }
  body.signature = await epusdtSign(bodyForSign, secretKey)

  const resp = await fetch(`${gatewayUrl}/payments/gmpay/v1/order/create-transaction`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  const text = await resp.text()
  if (!resp.ok) throw apiError(400, 'error.payment_create_failed')
  const raw = jsonParse<Record<string, any>>(text, {})
  const data = raw.data && typeof raw.data === 'object' ? (raw.data as Record<string, any>) : {}
  const tradeId = String(raw.trade_id || data.trade_id || data.id || '').trim()
  if (!tradeId) throw apiError(400, 'error.payment_create_failed')
  return {
    payUrl: `${gatewayUrl}/pay/checkout-counter/${encodeURIComponent(tradeId)}`,
    qrCode: '',
    providerRef: tradeId,
    payload: { gateway: 'epusdt', trade_id: tradeId, order_id: payment.payment_no },
  }
}

// ---------- paypal (REST v2) ----------

const PAYPAL_DEFAULT_BASE = 'https://api-m.paypal.com'

async function paypalAccessToken(cfg: Record<string, any>): Promise<string> {
  const base = String(cfg.base_url || PAYPAL_DEFAULT_BASE).trim().replace(/\/+$/, '')
  const clientId = String(cfg.client_id || '').trim()
  const clientSecret = String(cfg.client_secret || '').trim()
  if (!clientId || !clientSecret) throw apiError(400, 'error.payment_create_failed')
  const resp = await fetch(`${base}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
    },
    body: 'grant_type=client_credentials',
  })
  if (!resp.ok) throw apiError(400, 'error.payment_create_failed')
  const data = jsonParse<Record<string, any>>(await resp.text(), {})
  const token = String(data.access_token || '')
  if (!token) throw apiError(400, 'error.payment_create_failed')
  return token
}

function paypalConvertAmount(cfg: Record<string, any>, cents: number, orderCurrency: string): { currency: string; value: string } {
  const target = String(cfg.target_currency || '').trim().toUpperCase()
  const rate = Number(cfg.exchange_rate || 0)
  if (target && rate > 0 && target !== orderCurrency.toUpperCase()) {
    const converted = Math.round((cents / 100) * rate * 100) / 100
    return { currency: target, value: converted.toFixed(2) }
  }
  return { currency: orderCurrency.toUpperCase(), value: fmtMoney(cents) }
}

async function createPaypalPayment(
  env: Env,
  c: Context,
  channel: ChannelRow,
  order: OrderRow,
  payableCents: number,
): Promise<{ payUrl: string; qrCode: string; payload: Record<string, any>; providerRef: string }> {
  const cfg = jsonParse<Record<string, any>>(channel.config_json, {})
  const base = String(cfg.base_url || PAYPAL_DEFAULT_BASE).trim().replace(/\/+$/, '')
  const origin = siteOrigin(env, c)
  const token = await paypalAccessToken(cfg)
  const amount = paypalConvertAmount(cfg, payableCents, order.currency)
  const returnUrl = String(cfg.return_url || `${origin}/pay?guest=1&order_no=${encodeURIComponent(order.order_no)}&pp_return=1`)
  const cancelUrl = String(cfg.cancel_url || `${origin}/pay?guest=1&order_no=${encodeURIComponent(order.order_no)}`)
  const appContext: Record<string, string> = {
    return_url: returnUrl,
    cancel_url: cancelUrl,
    user_action: String(cfg.user_action || 'PAY_NOW'),
    shipping_preference: String(cfg.shipping_preference || 'NO_SHIPPING'),
  }
  if (cfg.brand_name) appContext.brand_name = String(cfg.brand_name)
  if (cfg.locale) appContext.locale = String(cfg.locale)
  if (cfg.landing_page) appContext.landing_page = String(cfg.landing_page)

  const resp = await fetch(`${base}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'PayPal-Request-Id': order.order_no,
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          invoice_id: order.order_no,
          amount: { currency_code: amount.currency, value: amount.value },
          description: `Order ${order.order_no}`,
        },
      ],
      application_context: appContext,
    }),
  })
  const raw = jsonParse<Record<string, any>>(await resp.text(), {})
  if (!resp.ok) throw apiError(400, 'error.payment_create_failed')
  const orderId = String(raw.id || '')
  const links: any[] = Array.isArray(raw.links) ? raw.links : []
  const approve = links.find((l) => l?.rel === 'approve')?.href || ''
  if (!orderId || !approve) throw apiError(400, 'error.payment_create_failed')
  return {
    payUrl: String(approve),
    qrCode: '',
    providerRef: orderId,
    payload: { gateway: 'paypal', paypal_order_id: orderId, currency: amount.currency, value: amount.value },
  }
}

async function capturePaypalOrder(env: Env, channel: ChannelRow, payment: PaymentRow): Promise<boolean> {
  const cfg = jsonParse<Record<string, any>>(channel.config_json, {})
  const base = String(cfg.base_url || PAYPAL_DEFAULT_BASE).trim().replace(/\/+$/, '')
  const orderId = payment.gateway_order_no || payment.provider_ref
  if (!orderId) return false
  const token = await paypalAccessToken(cfg)
  const captured = await tryPaypalCapture(`${base}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, token)
  if (captured) return true
  // 可能已被捕获（重复触发）：读取当前订单状态
  const resp = await fetch(`${base}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const raw = jsonParse<Record<string, any>>(await resp.text(), {})
  return String(raw.status || '') === 'COMPLETED'
}

async function tryPaypalCapture(url: string, token: string): Promise<boolean> {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: '{}',
  })
  const raw = jsonParse<Record<string, any>>(await resp.text(), {})
  if (resp.ok && String(raw.status || '') === 'COMPLETED') return true
  if (resp.status === 422) {
    const details = raw?.details
    if (Array.isArray(details) && details.some((d: any) => d?.issue === 'ORDER_ALREADY_CAPTURED')) return true
  }
  return false
}

// ---------- perpay (native API v1, HMAC-SHA256) ----------
//
// PerPay 面向个人站长的支付宝个人收款系统：下单后在 PerPay 收银台按页面应付金额扫码付款，
// PerPay 查账确认入账后把订单标记为 CONFIRMED。原生 API 的 notify_url / return_url 必须是
// 已配置的公网 HTTPS 域名，本地 http://127.0.0.1 无法作为回调地址，因此这里省略回调地址，
// 由工作端主动查单（支付页轮询 capture + 定时任务兜底）确认结果。

const PERPAY_EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const PERPAY_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const PERPAY_CLIENT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/
const PERPAY_SECRET = /^[A-Za-z0-9_-]{43}$/
const PERPAY_MERCHANT_NO = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
const PERPAY_CHECKOUT_PATH = /^\/checkout\/pct1_[A-Za-z0-9_-]{43}$/

interface PerpayConfig {
  origin: string
  clientId: string
  secret: string
  subject: string
}

export interface PerpaySnapshot {
  orderId: string
  merchantOrderNo: string
  currency: string
  requestedAmountCents: number
  payableAmountCents: number
  receivedAmountCents: number | null
  paymentStatus: string
  refundStatus: string
  version: number
  checkoutStatus: string | null
  checkoutUrl: string | null
  expiresAt: string | null
}

function perpayOrigin(raw: unknown): string {
  let url: URL
  try {
    url = new URL(String(raw || '').trim())
  } catch {
    return ''
  }
  const host = url.hostname
  const loopback = host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]'
  if (url.protocol === 'http:') {
    if (!loopback) return ''
  } else if (url.protocol !== 'https:') {
    return ''
  }
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return ''
  return url.origin
}

function readPerpayConfig(channel: ChannelRow): PerpayConfig | null {
  const cfg = jsonParse<Record<string, any>>(channel.config_json, {})
  const origin = perpayOrigin(cfg.gateway_url || cfg.base_url)
  const clientId = String(cfg.client_id || '').trim()
  const secret = String(cfg.api_secret || '').trim()
  if (!origin || !PERPAY_CLIENT_ID.test(clientId) || !PERPAY_SECRET.test(secret)) return null
  try {
    const bytes = b64urlDecode(secret)
    if (bytes.length !== 32 || b64urlEncodeBytes(bytes) !== secret) return null
  } catch {
    return null
  }
  return { origin, clientId, secret, subject: String(cfg.subject || '').trim() }
}

/** PerPay 原生 API 请求签名头（HMAC-SHA256，密钥为 base64url 解码后的 32 字节）。 */
export async function perpaySignHeaders(
  secretBase64Url: string,
  clientId: string,
  method: string,
  target: string,
  body: string,
  nowMs = Date.now(),
  nonce?: string,
): Promise<Record<string, string>> {
  if (!PERPAY_CLIENT_ID.test(clientId) || !PERPAY_SECRET.test(secretBase64Url)) throw new Error('invalid perpay credentials')
  const secretBytes = b64urlDecode(secretBase64Url)
  if (secretBytes.length !== 32) throw new Error('invalid perpay secret length')
  const upperMethod = method.toUpperCase()
  const timestamp = String(Math.floor(nowMs / 1000))
  const nonceValue = nonce || b64urlEncodeBytes(crypto.getRandomValues(new Uint8Array(32)))
  const digest = body.length > 0 ? await sha256Hex(body) : PERPAY_EMPTY_SHA256
  const material = ['PERPAY-HMAC-SHA256', 'v1', upperMethod, target, timestamp, nonceValue, clientId, digest].join('\n')
  const key = await crypto.subtle.importKey(
    'raw',
    secretBytes as unknown as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signatureBytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(material)))
  let signature = ''
  for (const b of signatureBytes) signature += b.toString(16).padStart(2, '0')
  const headers: Record<string, string> = {
    'X-PerPay-Client-Id': clientId,
    'X-PerPay-Timestamp': timestamp,
    'X-PerPay-Nonce': nonceValue,
    'X-PerPay-Signature-Version': 'v1',
    'X-PerPay-Signature': signature,
  }
  if (body.length > 0) headers['Content-Type'] = 'application/json'
  return headers
}

async function perpayRequest(
  cfg: PerpayConfig,
  method: 'GET' | 'POST',
  target: string,
  data?: Record<string, unknown>,
): Promise<{ status: number; data: Record<string, any> | null }> {
  const body = data === undefined ? '' : JSON.stringify(data)
  const headers = await perpaySignHeaders(cfg.secret, cfg.clientId, method, target, body)
  // Workers 运行时 fetch 不支持 redirect: 'error'，用 manual 且不跟随跳转（3xx 会被当作失败）
  const init: RequestInit = { method, headers, redirect: 'manual' }
  if (method !== 'GET' && body !== '') init.body = body
  const resp = await fetch(`${cfg.origin}${target}`, init)
  const text = await resp.text()
  if (!/^application\/json(?:;|$)/i.test(resp.headers.get('content-type') || '')) {
    return { status: resp.status, data: null }
  }
  const raw = jsonParse<Record<string, any>>(text, {})
  const payload = raw && typeof raw === 'object' ? (raw as Record<string, any>) : {}
  const dataObj = payload.data && typeof payload.data === 'object' ? (payload.data as Record<string, any>) : null
  return { status: resp.status, data: dataObj }
}

/** 校验 PerPay 订单快照：单号、币种、原价必须与本地支付记录一致，收银台地址必须属于配置的 PerPay 来源。 */
export function validatePerpaySnapshot(
  data: Record<string, any> | null | undefined,
  origin: string,
  merchantOrderNo: string,
  expectedAmountCents: number,
): PerpaySnapshot | null {
  if (!data || typeof data !== 'object') return null
  const orderId = String(data.order_id || '')
  const no = String(data.merchant_order_no || '')
  const currency = String(data.currency || '')
  const requested = Number(data.requested_amount_cents)
  const payable = Number(data.payable_amount_cents)
  const receivedRaw = data.received_amount_cents
  const received = receivedRaw === null || receivedRaw === undefined ? null : Number(receivedRaw)
  const paymentStatus = String(data.payment?.status || '')
  const refundStatus = String(data.refund?.status || 'NONE')
  const version = Number(data.version)
  const checkoutStatus = data.checkout?.status === undefined || data.checkout?.status === null ? null : String(data.checkout.status)
  const expiresAt = data.checkout?.expires_at === undefined || data.checkout?.expires_at === null ? null : String(data.checkout.expires_at)

  if (!PERPAY_UUID.test(orderId) || no !== merchantOrderNo || currency !== 'CNY') return null
  if (!Number.isSafeInteger(requested) || requested !== expectedAmountCents) return null
  if (!Number.isSafeInteger(payable) || payable < requested) return null
  if (received !== null && (!Number.isSafeInteger(received) || received < 0)) return null
  if (!['UNPAID', 'CONFIRMED', 'DISPUTED'].includes(paymentStatus)) return null
  if (!['NONE', 'PARTIAL', 'FULL'].includes(refundStatus)) return null
  if (paymentStatus === 'CONFIRMED' && (received === null || received < 1)) return null
  if (!Number.isSafeInteger(version) || version < 1) return null

  let checkoutUrl: string | null = null
  const rawCheckoutUrl = data.checkout?.checkout_url
  if (rawCheckoutUrl !== undefined && rawCheckoutUrl !== null && rawCheckoutUrl !== '') {
    let url: URL
    try {
      url = new URL(String(rawCheckoutUrl))
    } catch {
      return null
    }
    if (
      url.origin !== origin ||
      url.username !== '' ||
      url.password !== '' ||
      url.search !== '' ||
      url.hash !== '' ||
      !PERPAY_CHECKOUT_PATH.test(url.pathname)
    ) {
      return null
    }
    checkoutUrl = url.href
  }

  return {
    orderId,
    merchantOrderNo: no,
    currency,
    requestedAmountCents: requested,
    payableAmountCents: payable,
    receivedAmountCents: received,
    paymentStatus,
    refundStatus,
    version,
    checkoutStatus,
    checkoutUrl,
    expiresAt,
  }
}

async function createPerpayPayment(
  env: Env,
  c: Context,
  channel: ChannelRow,
  order: OrderRow,
  payment: PaymentRow,
  payableCents: number,
): Promise<{ payUrl: string; qrCode: string; payload: Record<string, any>; providerRef: string }> {
  void env
  void c
  const cfg = readPerpayConfig(channel)
  if (!cfg) throw apiError(400, 'error.payment_create_failed')
  // 每次发起支付都有新的 payment_no，作为 PerPay 商户单号：旧收银台关闭后重新支付不会撞单号幂等重放。
  const merchantOrderNo = payment.payment_no
  if (!PERPAY_MERCHANT_NO.test(merchantOrderNo) || !Number.isSafeInteger(payableCents) || payableCents < 1) {
    throw apiError(400, 'error.payment_create_failed')
  }
  const productName = (cfg.subject || `订单 ${order.order_no}`).trim().slice(0, 200)
  if (!productName || /[\u0000-\u001f\u007f]/.test(productName)) throw apiError(400, 'error.payment_create_failed')

  let res: { status: number; data: Record<string, any> | null }
  try {
    res = await perpayRequest(cfg, 'POST', '/api/v1/orders', {
      idempotency_key: `pay-${payment.payment_no}`,
      merchant_order_no: merchantOrderNo,
      amount_cents: payableCents,
      product_name: productName,
    })
  } catch (err) {
    console.error('perpay create order request failed', payment.payment_no, err)
    throw apiError(400, 'error.payment_create_failed')
  }
  if (res.status !== 201 && res.status !== 200) {
    console.error('perpay create order rejected', payment.payment_no, res.status)
    throw apiError(400, 'error.payment_create_failed')
  }
  const snapshot = validatePerpaySnapshot(res.data, cfg.origin, merchantOrderNo, payableCents)
  if (!snapshot || snapshot.paymentStatus !== 'UNPAID' || snapshot.checkoutStatus !== 'OPEN' || !snapshot.checkoutUrl) {
    console.error('perpay create order snapshot invalid', payment.payment_no)
    throw apiError(400, 'error.payment_create_failed')
  }
  return {
    payUrl: snapshot.checkoutUrl,
    qrCode: '',
    providerRef: snapshot.orderId,
    payload: {
      gateway: 'perpay',
      order_id: snapshot.orderId,
      merchant_order_no: snapshot.merchantOrderNo,
      requested_amount_cents: snapshot.requestedAmountCents,
      payable_amount_cents: snapshot.payableAmountCents,
      version: snapshot.version,
      checkout_url: snapshot.checkoutUrl,
      expires_at: snapshot.expiresAt,
    },
  }
}

/**
 * 主动向 PerPay 查单并在确认收款后完成入账。返回是否已支付成功。
 * 网络/解析异常按未确认处理（false），等待下一次轮询或定时任务重试。
 */
export async function syncPerpayPayment(env: Env, payment: PaymentRow, channel?: ChannelRow | null): Promise<boolean> {
  if (payment.status === 'success') return true
  // pending：订单仍在待支付；expired：订单已过期但买家随后付款，需要补查并补发货。
  if (payment.status !== 'pending' && payment.status !== 'expired') return false
  const ch = channel === undefined ? await findChannel(env, payment.channel_id) : channel
  if (!ch) return false
  const cfg = readPerpayConfig(ch)
  if (!cfg) return false
  const stored = jsonParse<Record<string, any>>(payment.provider_payload_json, {})
  const merchantOrderNo = String(stored.merchant_order_no || payment.payment_no)
  if (!PERPAY_MERCHANT_NO.test(merchantOrderNo)) return false
  const orderId = String(payment.gateway_order_no || payment.provider_ref || '')
  const target = PERPAY_UUID.test(orderId)
    ? `/api/v1/orders/${orderId}`
    : `/api/v1/orders/by-merchant-no/${merchantOrderNo}`

  let res: { status: number; data: Record<string, any> | null }
  try {
    res = await perpayRequest(cfg, 'GET', target)
  } catch (err) {
    console.error('perpay query failed', payment.payment_no, err)
    return false
  }
  if (res.status === 404) return false
  if (res.status < 200 || res.status >= 300) {
    console.error('perpay query rejected', payment.payment_no, res.status)
    return false
  }
  const snapshot = validatePerpaySnapshot(res.data, cfg.origin, merchantOrderNo, Number(payment.amount))
  if (!snapshot) {
    console.error('perpay query snapshot invalid', payment.payment_no)
    return false
  }
  if (orderId && snapshot.orderId !== orderId) return false
  if (snapshot.paymentStatus !== 'CONFIRMED') return false
  await applyPaymentSuccess(
    env,
    payment,
    {
      gateway: 'perpay',
      order_id: snapshot.orderId,
      merchant_order_no: snapshot.merchantOrderNo,
      requested_amount_cents: snapshot.requestedAmountCents,
      payable_amount_cents: snapshot.payableAmountCents,
      received_amount_cents: snapshot.receivedAmountCents,
      payment_status: snapshot.paymentStatus,
      basis: res.data?.payment?.basis ?? null,
      version: snapshot.version,
    },
    snapshot.orderId,
    // 订单过期后买家才付款：支付记录已被置为 expired，仍允许入账并补发货。
    { allowExpiredPayment: payment.status === 'expired' },
  )
  // 已被其它入口（轮询/定时任务）抢先置为 success 时同样视为已支付成功。
  return true
}

/**
 * 订单维度的 PerPay 查单：只处理该订单自己的支付记录，绝不按金额去匹配其它订单。
 * 订单待支付或已过期时，逐条（新的优先）查询并确认；已确认的立即入账。
 * 返回本次是否有支付记录被确认为成功。
 */
export async function syncOrderPerpayPayments(env: Env, order: OrderRow): Promise<boolean> {
  if (order.status !== 'pending_payment' && order.status !== 'expired') return false
  const res = await env.DB.prepare(
    `SELECT * FROM payments WHERE order_id = ? AND provider_type = 'perpay' AND status IN ('pending', 'expired') ORDER BY id DESC LIMIT 5`,
  )
    .bind(order.id)
    .all()
  for (const row of (res.results || []) as unknown as PaymentRow[]) {
    try {
      if (await syncPerpayPayment(env, row)) return true
    } catch (err) {
      console.error('sync order perpay payment failed', row.payment_no, err)
    }
  }
  return false
}

/**
 * 过期后仍重试查单的时间窗：订单过期超过 1 小时后不再由定时任务自动重试，
 * 避免无人付款的过期单在 24 小时内每 5 分钟被反复查询。管理员仍可在订单详情手动触发查单。
 */
const PERPAY_LATE_SYNC_WINDOW_MS = 60 * 60 * 1000

/**
 * 定时任务兜底：同步仍在待支付的 PerPay 订单（买家付款后关掉了支付页也能入账），
 * 以及订单已过期、支付记录随之被置为 expired 但买家其实是扫码后才付款的订单（补查后补发货）。
 */
export async function syncPendingPerpayPayments(env: Env, limit = 50): Promise<void> {
  const cutoff = new Date(Date.now() - PERPAY_LATE_SYNC_WINDOW_MS).toISOString()
  const res = await env.DB.prepare(
    `SELECT p.* FROM payments p JOIN orders o ON o.id = p.order_id
     WHERE p.provider_type = 'perpay'
       AND p.status IN ('pending', 'expired')
       AND (o.status = 'pending_payment' OR (o.status = 'expired' AND o.expires_at IS NOT NULL AND o.expires_at >= ?))
     ORDER BY p.id DESC LIMIT ?`,
  )
    .bind(cutoff, limit)
    .all()
  for (const row of (res.results || []) as unknown as PaymentRow[]) {
    try {
      await syncPerpayPayment(env, row)
    } catch (err) {
      console.error('sync perpay payment failed', row.payment_no, err)
    }
  }
}

// ---------- payment creation ----------

export async function createPaymentForOrder(
  env: Env,
  c: Context,
  order: OrderRow,
  channel: ChannelRow,
  source: 'guest' | 'admin' = 'guest',
): Promise<PaymentRow> {
  if (order.status !== 'pending_payment') throw apiError(400, 'error.order_not_payable')
  if (isExpired(order.expires_at)) {
    await expireOrder(env, order, 'expired')
    throw apiError(400, 'error.order_expired')
  }
  if (!channel || Number(channel.is_active) !== 1) throw apiError(404, 'error.payment_channel_not_found')

  const total = Number(order.total_amount || 0)
  const feeRate = Number(channel.fee_rate || 0)
  const fixedFee = Number(channel.fixed_fee || 0)
  const fee = feeRate > 0 || fixedFee > 0 ? Math.round((total * feeRate) / 100) + fixedFee : 0
  const payable = total + fee
  if (Number(channel.min_amount || 0) > 0 && payable < Number(channel.min_amount)) {
    throw apiError(400, 'error.payment_amount_out_of_range')
  }
  if (Number(channel.max_amount || 0) > 0 && payable > Number(channel.max_amount)) {
    throw apiError(400, 'error.payment_amount_out_of_range')
  }

  const now = nowIso()
  const paymentNo = genPaymentNo()
  const expiresAt = order.expires_at || addMinutesIso(orderExpireMinutes(env))

  const insert = await env.DB.prepare(
    `INSERT INTO payments (payment_no, order_id, order_no, channel_id, provider_type, channel_type, interaction_mode, amount, fee_amount, currency, status, created_at, updated_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
  )
    .bind(
      paymentNo,
      order.id,
      order.order_no,
      channel.id,
      channel.provider_type,
      channel.channel_type,
      redirectInteractionMode(channel),
      payable,
      fee,
      order.currency,
      now,
      now,
      expiresAt,
    )
    .run()
  const paymentId = Number(insert.meta?.last_row_id || 0)
  if (!paymentId) throw apiError(500, 'error.internal')

  let payment: PaymentRow = {
    id: paymentId,
    payment_no: paymentNo,
    order_id: order.id,
    order_no: order.order_no,
    channel_id: channel.id,
    provider_type: channel.provider_type,
    channel_type: channel.channel_type,
    interaction_mode: redirectInteractionMode(channel),
    amount: payable,
    fee_amount: fee,
    currency: order.currency,
    status: 'pending',
    provider_ref: '',
    gateway_order_no: '',
    provider_payload_json: '{}',
    pay_url: '',
    qr_code: '',
    wallet_address: '',
    chain_amount: '',
    chain: '',
    token_id: '',
    created_at: now,
    updated_at: now,
    paid_at: null,
    expires_at: expiresAt,
    callback_at: null,
  }

  const provider = String(channel.provider_type || '').toLowerCase()
  try {
    if (provider === 'manual') {
      payment.pay_url = ''
      payment.qr_code = ''
    } else if (provider === 'epay') {
      const r = await createEpayPayment(env, c, channel, order, payable)
      payment.pay_url = r.payUrl
      payment.qr_code = r.qrCode
      payment.provider_payload_json = jsonStringify(r.payload)
    } else if (provider === 'epusdt') {
      const r = await createEpusdtPayment(env, c, channel, order, payment, payable)
      payment.pay_url = r.payUrl
      payment.qr_code = r.qrCode
      payment.provider_ref = r.providerRef
      payment.gateway_order_no = r.providerRef
      payment.provider_payload_json = jsonStringify(r.payload)
    } else if (provider === 'paypal') {
      const r = await createPaypalPayment(env, c, channel, order, payable)
      payment.pay_url = r.payUrl
      payment.qr_code = r.qrCode
      payment.provider_ref = r.providerRef
      payment.gateway_order_no = r.providerRef
      payment.provider_payload_json = jsonStringify(r.payload)
    } else if (provider === 'perpay') {
      const r = await createPerpayPayment(env, c, channel, order, payment, payable)
      payment.pay_url = r.payUrl
      payment.qr_code = r.qrCode
      payment.provider_ref = r.providerRef
      payment.gateway_order_no = r.providerRef
      payment.provider_payload_json = jsonStringify(r.payload)
    } else {
      throw apiError(400, 'error.payment_create_failed')
    }
  } catch (err) {
    await env.DB.prepare(`UPDATE payments SET status = 'failed', updated_at = ? WHERE id = ?`).bind(nowIso(), paymentId).run()
    if (err instanceof Error && 'statusCode' in err) throw err
    throw apiError(400, 'error.payment_create_failed')
  }

  await env.DB.prepare(
    `UPDATE payments SET pay_url = ?, qr_code = ?, provider_ref = ?, gateway_order_no = ?, provider_payload_json = ?, interaction_mode = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(
      payment.pay_url,
      payment.qr_code,
      payment.provider_ref,
      payment.gateway_order_no,
      payment.provider_payload_json,
      payment.interaction_mode,
      nowIso(),
      paymentId,
    )
    .run()

  // 同一订单旧的待支付记录标记为过期（被新支付链接替换）
  await env.DB.prepare(`UPDATE payments SET status = 'expired', updated_at = ? WHERE order_id = ? AND status = 'pending' AND id <> ?`)
    .bind(nowIso(), order.id, paymentId)
    .run()

  void source
  return payment
}

export async function findChannel(env: Env, channelId: number): Promise<ChannelRow | null> {
  return await env.DB.prepare('SELECT * FROM payment_channels WHERE id = ?').bind(channelId).first<ChannelRow>()
}

export async function getLatestPendingPayment(env: Env, orderId: number): Promise<PaymentRow | null> {
  return await env.DB.prepare(
    `SELECT * FROM payments WHERE order_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1`,
  )
    .bind(orderId)
    .first<PaymentRow>()
}

/**
 * 支付成功入口（回调 / 主动查询 / 管理员补单共用）。
 * 以 payments.status 'pending' → 'success' 的条件更新保证幂等：只有赢得这次更新的调用继续发货。
 */
export async function applyPaymentSuccess(
  env: Env,
  payment: PaymentRow,
  payload: Record<string, any> = {},
  providerRef = '',
  options?: { allowExpiredPayment?: boolean },
): Promise<boolean> {
  const now = nowIso()
  // allowExpiredPayment：订单过期后买家才完成付款时，支付记录已被置为 expired，仍需入账并补发货。
  const fromStatuses = options?.allowExpiredPayment ? ['pending', 'expired'] : ['pending']
  const upd = await env.DB.prepare(
    `UPDATE payments SET status = 'success', paid_at = ?, callback_at = ?, updated_at = ?, provider_payload_json = ?, provider_ref = CASE WHEN ? <> '' THEN ? ELSE provider_ref END
     WHERE id = ? AND status IN (${fromStatuses.map(() => '?').join(', ')})`,
  )
    .bind(now, now, now, jsonStringify(payload), providerRef, providerRef, payment.id, ...fromStatuses)
    .run()
  if (Number(upd.meta?.changes ?? 0) !== 1) return false

  const order = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(payment.order_id).first<OrderRow>()
  if (!order) return true

  if (order.status === 'expired') {
    // 过期后到账：补回库存并补发货（expired → paid/delivered）；库存不足时留给管理员手动交付。
    await settleExpiredOrderPayment(env, order)
  } else {
    const orderUpd = await env.DB.prepare(
      `UPDATE orders SET status = 'paid', paid_at = ?, paid_amount = total_amount, updated_at = ? WHERE id = ? AND status = 'pending_payment'`,
    )
      .bind(now, now, order.id)
      .run()

    if (Number(orderUpd.meta?.changes ?? 0) === 1) {
      await fulfillOrder(env, { ...order, status: 'paid', paid_at: now })
    } else {
      // 订单已非待支付（被取消后到账）：只记录支付成功，供管理员人工处理
      await env.DB.prepare('UPDATE orders SET paid_amount = total_amount, updated_at = ? WHERE id = ?').bind(now, order.id).run()
    }
  }

  await env.DB.prepare(`UPDATE payments SET status = 'expired', updated_at = ? WHERE order_id = ? AND status = 'pending' AND id <> ?`)
    .bind(now, order.id, payment.id)
    .run()
  return true
}

export async function capturePayment(env: Env, payment: PaymentRow): Promise<boolean> {
  const provider = String(payment.provider_type || '').toLowerCase()
  if (provider === 'perpay') return await syncPerpayPayment(env, payment)
  if (provider !== 'paypal') return false
  if (payment.status !== 'pending') return payment.status === 'success'
  const channel = await findChannel(env, payment.channel_id)
  if (!channel) return false
  const completed = await capturePaypalOrder(env, channel, payment)
  if (!completed) return false
  return await applyPaymentSuccess(env, payment, { gateway: 'paypal', capture: true }, payment.gateway_order_no)
}

// ---------- callbacks ----------

export interface NotifyOutcome {
  ok: boolean
  body: string
  contentType: string
  httpStatus: number
}

export async function handleEpayNotify(env: Env, params: Record<string, string>): Promise<NotifyOutcome> {
  const fail: NotifyOutcome = { ok: false, body: 'fail', contentType: 'text/plain; charset=utf-8', httpStatus: 200 }
  const orderNo = String(params.out_trade_no || '').trim()
  if (!orderNo) return fail
  const order = await env.DB.prepare('SELECT * FROM orders WHERE order_no = ?').bind(orderNo).first<OrderRow>()
  if (!order) return fail
  const payment = await getLatestPendingPayment(env, order.id)
  if (!payment) return fail
  const channel = await findChannel(env, payment.channel_id)
  if (!channel) return fail
  const cfg = jsonParse<Record<string, any>>(channel.config_json, {})
  const merchantKey = String(cfg.merchant_key || '').trim()
  const merchantId = String(cfg.merchant_id || '').trim()
  if (!merchantKey || !merchantId) return fail
  if (String(params.pid || '').trim() !== merchantId) return fail
  const sign = String(params.sign || '').trim().toLowerCase()
  const expected = md5Hex(epaySignContent(params) + merchantKey).toLowerCase()
  if (!sign || sign !== expected) return fail
  const tradeStatus = String(params.trade_status || '').trim()
  if (tradeStatus !== 'TRADE_SUCCESS' && tradeStatus !== 'TRADE_FINISHED') return fail
  const paidCents = toCents(params.money)
  if (paidCents === null || paidCents !== Number(payment.amount)) return fail
  await applyPaymentSuccess(env, payment, params, String(params.trade_no || ''))
  return { ok: true, body: 'success', contentType: 'text/plain; charset=utf-8', httpStatus: 200 }
}

export async function handleEpusdtNotify(env: Env, data: Record<string, any>): Promise<NotifyOutcome> {
  const ok: NotifyOutcome = { ok: true, body: '{"status_code":0,"message":"success"}', contentType: 'application/json', httpStatus: 200 }
  const fail: NotifyOutcome = { ok: false, body: '{"status_code":1,"message":"fail"}', contentType: 'application/json', httpStatus: 200 }
  const gatewayOrderId = String(data.order_id || '').trim()
  if (!gatewayOrderId) return fail
  let payment = await env.DB.prepare('SELECT * FROM payments WHERE payment_no = ?').bind(gatewayOrderId).first<PaymentRow>()
  if (!payment) {
    const order = await env.DB.prepare('SELECT * FROM orders WHERE order_no = ?').bind(gatewayOrderId).first<OrderRow>()
    if (order) payment = await getLatestPendingPayment(env, order.id)
  }
  if (!payment) return fail
  const channel = await findChannel(env, payment.channel_id)
  if (!channel) return fail
  const cfg = jsonParse<Record<string, any>>(channel.config_json, {})
  const secretKey = String(cfg.secret_key || '').trim()
  if (!secretKey) return fail
  if (String(cfg.pid || '').trim() && String(data.pid || '').trim() !== String(cfg.pid).trim()) return fail
  const status = Number(data.status)
  if (status !== 2) return fail
  const signParams: Record<string, unknown> = {
    pid: data.pid,
    trade_id: data.trade_id,
    order_id: data.order_id,
    amount: Number(data.amount),
    actual_amount: Number(data.actual_amount),
    receive_address: data.receive_address || '',
    token: data.token || '',
    block_transaction_id: data.block_transaction_id || '',
    status,
  }
  const expected = await epusdtSign(signParams, secretKey)
  if (String(data.signature || '').trim().toLowerCase() !== expected.toLowerCase()) return fail
  const amountCents = toCents(data.amount)
  if (amountCents === null || amountCents !== Number(payment.amount)) return fail
  await applyPaymentSuccess(env, payment, data, String(data.trade_id || ''))
  return ok
}
