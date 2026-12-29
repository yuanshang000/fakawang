import { describe, expect, it, vi } from 'vitest'
import { createHmac } from 'node:crypto'
import {
  addMinutesIso,
  b64urlDecode,
  b64urlEncodeBytes,
  fmtMoney,
  isEmailValid,
  isExpired,
  normalizeLocale,
  normalizeSlug,
  slugify,
  toCents,
  translate,
} from '../src/lib/core'
import { hmacSha256Hex, md5Hex, sha256Hex, timingSafeEqual } from '../src/lib/crypto'
import {
  capturePayment,
  handleEpayNotify,
  handleEpusdtNotify,
  perpaySignHeaders,
  serializePaymentResult,
  syncPerpayPayment,
  validatePerpaySnapshot,
} from '../src/lib/payments'
import type { Env } from '../src/lib/core'

// ------------------------------------------------------------------ fake D1
type Row = Record<string, any>

class FakeDB {
  orders: Row[] = []
  payments: Row[] = []
  channels: Row[] = []

  prepare(sql: string) {
    const self = this
    let params: any[] = []
    const stmt = {
      bind(...args: any[]) {
        params = args
        return stmt
      },
      async first() {
        return self.first(sql, params)
      },
      async all() {
        return self.all(sql, params)
      },
      async run() {
        return self.run(sql, params)
      },
    }
    return stmt
  }

  all(sql: string, p: any[]): { results: Row[] } {
    if (sql.includes('FROM order_items WHERE order_id = ?')) return { results: [] }
    if (sql.includes("FROM payments WHERE order_id = ? AND provider_type = 'perpay'")) {
      return {
        results: this.payments
          .filter((x) => x.order_id === p[0] && x.provider_type === 'perpay' && ['pending', 'expired'].includes(x.status))
          .sort((a, b) => b.id - a.id)
          .slice(0, 5),
      }
    }
    throw new Error('FakeDB: unexpected all query: ' + sql)
  }

  first(sql: string, p: any[]): Row | null {
    if (sql.includes('FROM orders WHERE order_no = ?')) return this.orders.find((o) => o.order_no === p[0]) || null
    if (sql.includes('FROM orders WHERE id = ?')) return this.orders.find((o) => o.id === p[0]) || null
    if (sql.includes("FROM payments WHERE order_id = ? AND status = 'pending'")) {
      return this.payments.filter((x) => x.order_id === p[0] && x.status === 'pending').sort((a, b) => b.id - a.id)[0] || null
    }
    if (sql.includes('FROM payments WHERE payment_no = ?')) return this.payments.find((x) => x.payment_no === p[0]) || null
    if (sql.includes('FROM payment_channels WHERE id = ?')) return this.channels.find((c) => c.id === p[0]) || null
    throw new Error('FakeDB: unexpected query: ' + sql)
  }

  run(sql: string, p: any[]) {
    if (sql.startsWith("UPDATE payments SET status = 'success'")) {
      // allowExpiredPayment 会在 WHERE 后追加 status IN (...) 条件，对应末尾参数。
      const allowed = p.length > 7 ? p.slice(7) : ['pending']
      const payment = this.payments.find((x) => x.id === p[6] && allowed.includes(x.status))
      if (!payment) return { meta: { changes: 0 } }
      payment.status = 'success'
      payment.paid_at = p[0]
      payment.provider_ref = p[4]
      return { meta: { changes: 1 } }
    }
    if (sql.startsWith("UPDATE payments SET status = 'expired'")) {
      let changes = 0
      for (const x of this.payments) {
        if (x.order_id === p[1] && x.status === 'pending' && x.id !== p[2]) {
          x.status = 'expired'
          changes += 1
        }
      }
      return { meta: { changes } }
    }
    if (sql.startsWith("UPDATE orders SET status = 'paid', paid_at")) {
      const order = this.orders.find((o) => o.id === p[2] && o.status === 'pending_payment')
      if (!order) return { meta: { changes: 0 } }
      order.status = 'paid'
      order.paid_at = p[0]
      return { meta: { changes: 1 } }
    }
    if (sql.startsWith("UPDATE orders SET status = 'paid'")) {
      const order = this.orders.find((o) => o.id === p[1] && o.status === 'pending_payment')
      if (!order) return { meta: { changes: 0 } }
      order.status = 'paid'
      return { meta: { changes: 1 } }
    }
    if (sql.startsWith('UPDATE orders SET paid_amount = total_amount')) {
      const order = this.orders.find((o) => o.id === p[1])
      if (order) order.paid_amount = order.total_amount
      return { meta: { changes: order ? 1 : 0 } }
    }
    throw new Error('FakeDB: unexpected update: ' + sql)
  }
}

function makeEnv(db: FakeDB): Env {
  return { DB: db } as unknown as Env
}

function epaySignContent(params: Record<string, string>): string {
  return Object.keys(params)
    .filter((k) => k !== 'sign' && k !== 'sign_type' && String(params[k] ?? '') !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&')
}

async function epusdtSign(params: Record<string, unknown>, secret: string): Promise<string> {
  const content = Object.keys(params)
    .filter((k) => k !== 'signature' && String(params[k] ?? '').trim() !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&')
  return (await hmacSha256Hex(secret, content)).toLowerCase()
}

// ------------------------------------------------------------------ amount
describe('money helpers', () => {
  it('formats integer cents as two-decimal strings', () => {
    expect(fmtMoney(1990)).toBe('19.90')
    expect(fmtMoney(0)).toBe('0.00')
    expect(fmtMoney(null)).toBe('0.00')
    expect(fmtMoney(5)).toBe('0.05')
    expect(fmtMoney(19900)).toBe('199.00')
  })

  it('parses yuan strings and numbers into integer cents', () => {
    expect(toCents('19.90')).toBe(1990)
    expect(toCents('0.01')).toBe(1)
    expect(toCents('199')).toBe(19900)
    expect(toCents(19.9)).toBe(1990)
    expect(toCents(' 8.80 ')).toBe(880)
  })

  it('rejects malformed amounts', () => {
    expect(toCents('abc')).toBeNull()
    expect(toCents('1.2.3')).toBeNull()
    expect(toCents('')).toBeNull()
    expect(toCents(null)).toBeNull()
    expect(toCents(Number.NaN)).toBeNull()
    expect(toCents('1e3')).toBeNull()
  })
})

// ------------------------------------------------------------------ crypto
describe('crypto helpers', () => {
  it('computes MD5 test vectors (including UTF-8 input)', async () => {
    expect(md5Hex('')).toBe('d41d8cd98f00b204e9800998ecf8427e')
    expect(md5Hex('abc')).toBe('900150983cd24fb0d6963f7d28e17f72')
    expect(md5Hex('订单-123')).toBe(md5Hex('订单-123'))
    expect(md5Hex('订单-123')).not.toBe(md5Hex('订单-124'))
    expect(md5Hex('a'.repeat(1000))).toHaveLength(32)
  })

  it('computes SHA-256 and HMAC-SHA256 test vectors', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(await hmacSha256Hex('key', 'The quick brown fox jumps over the lazy dog')).toBe(
      'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8',
    )
  })

  it('compares byte arrays in constant time', () => {
    const enc = new TextEncoder()
    expect(timingSafeEqual(enc.encode('abc'), enc.encode('abc'))).toBe(true)
    expect(timingSafeEqual(enc.encode('abc'), enc.encode('abd'))).toBe(false)
    expect(timingSafeEqual(enc.encode('abc'), enc.encode('abcd'))).toBe(false)
  })

  it('round-trips base64url without padding', () => {
    const encoded = b64urlEncodeBytes(new TextEncoder().encode('user@example.com\nsecret123'))
    expect(encoded).not.toMatch(/[+/=]/)
    expect(new TextDecoder().decode(b64urlDecode(encoded))).toBe('user@example.com\nsecret123')
  })
})

// ------------------------------------------------------------------ misc
describe('misc helpers', () => {
  it('normalizes locales and translates known keys', () => {
    expect(normalizeLocale('zh-TW')).toBe('zh-TW')
    expect(normalizeLocale('en-US')).toBe('en-US')
    expect(normalizeLocale('fr-FR')).toBe('zh-CN')
    expect(translate('error.guest_email_required', 'en-US')).not.toBe('error.guest_email_required')
    expect(translate('error.guest_email_required', 'zh-TW')).not.toBe(translate('error.guest_email_required', 'zh-CN'))
  })

  it('validates emails and slugs', () => {
    expect(isEmailValid('buyer@example.com')).toBe(true)
    expect(isEmailValid('not-an-email')).toBe(false)
    expect(slugify('Hello World!')).toBe('hello-world')
    expect(normalizeSlug('  my-slug ', 'fallback')).toBe('my-slug')
    expect(normalizeSlug('', 'fallback')).toBe('fallback')
  })

  it('handles expiry timestamps', () => {
    expect(isExpired(new Date(Date.now() - 1000).toISOString())).toBe(true)
    expect(isExpired(addMinutesIso(5))).toBe(false)
    expect(isExpired(null)).toBe(false)
  })
})

// ------------------------------------------------------------------ epay notify
describe('epay notify', () => {
  const merchantKey = 'merchant-secret-key'
  const merchantId = '1001'

  function setup(orderStatus: string) {
    const db = new FakeDB()
    db.channels.push({ id: 2, config_json: JSON.stringify({ merchant_id: merchantId, merchant_key: merchantKey }) })
    db.orders.push({ id: 10, order_no: 'DJ20260101000000000001', status: orderStatus, total_amount: 1990, paid_amount: 0 })
    db.payments.push({ id: 20, order_id: 10, channel_id: 2, payment_no: 'PAY20260101000000000003', amount: 1990, status: 'pending' })
    return { db, env: makeEnv(db) }
  }

  function signedParams(overrides: Record<string, string> = {}) {
    const params: Record<string, string> = {
      pid: merchantId,
      trade_no: 'EP202601010001',
      out_trade_no: 'DJ20260101000000000001',
      type: 'alipay',
      name: '订单 DJ20260101000000000001',
      money: '19.90',
      trade_status: 'TRADE_SUCCESS',
      ...overrides,
    }
    params.sign = md5Hex(epaySignContent(params) + merchantKey)
    params.sign_type = 'MD5'
    return params
  }

  it('marks the payment successful and the order paid for a valid callback', async () => {
    const { env, db } = setup('pending_payment')
    const out = await handleEpayNotify(env, signedParams())
    expect(out.ok).toBe(true)
    expect(out.body).toBe('success')
    expect(db.payments[0].status).toBe('success')
    expect(db.payments[0].provider_ref).toBe('EP202601010001')
    // 这里订单主状态交给 fulfillOrder 推进（假 DB 不模拟发货），验证订单状态已被守卫式更新
    expect(db.orders[0].status).toBe('paid')
  })

  it('is idempotent: a repeated callback does not fail the payment record', async () => {
    const { env, db } = setup('pending_payment')
    await handleEpayNotify(env, signedParams())
    const second = await handleEpayNotify(env, signedParams())
    expect(second.ok).toBe(false)
    expect(db.payments[0].status).toBe('success')
  })

  it('rejects a bad signature', async () => {
    const { env, db } = setup('pending_payment')
    const params = signedParams()
    params.sign = '0'.repeat(32)
    const out = await handleEpayNotify(env, params)
    expect(out.ok).toBe(false)
    expect(db.payments[0].status).toBe('pending')
    expect(db.orders[0].status).toBe('pending_payment')
  })

  it('rejects a tampered amount even with a valid signature', async () => {
    const { env, db } = setup('pending_payment')
    const out = await handleEpayNotify(env, signedParams({ money: '0.01' }))
    expect(out.ok).toBe(false)
    expect(db.payments[0].status).toBe('pending')
  })

  it('rejects a non-success trade status and unknown order', async () => {
    const { env, db } = setup('pending_payment')
    expect((await handleEpayNotify(env, signedParams({ trade_status: 'WAIT_BUYER_PAY' }))).ok).toBe(false)
    expect((await handleEpayNotify(env, signedParams({ out_trade_no: 'DJ-UNKNOWN' }))).ok).toBe(false)
    expect(db.payments[0].status).toBe('pending')
  })

  it('records payment success without resurrecting a canceled order', async () => {
    const { env, db } = setup('canceled')
    const out = await handleEpayNotify(env, signedParams())
    expect(out.ok).toBe(true)
    expect(db.payments[0].status).toBe('success')
    expect(db.orders[0].status).toBe('canceled')
    expect(db.orders[0].paid_amount).toBe(1990)
  })
})

// ------------------------------------------------------------------ epusdt notify
describe('epusdt notify', () => {
  const secretKey = 'epusdt-secret-key'
  const pid = '2001'

  function setup() {
    const db = new FakeDB()
    db.channels.push({ id: 3, config_json: JSON.stringify({ gateway_url: 'https://pay.example.com', pid, secret_key: secretKey }) })
    db.orders.push({ id: 30, order_no: 'DJ20260101000000000002', status: 'pending_payment', total_amount: 990, paid_amount: 0 })
    db.payments.push({ id: 40, order_id: 30, channel_id: 3, payment_no: 'PAY20260101000000000002', amount: 990, status: 'pending' })
    return { db, env: makeEnv(db) }
  }

  async function signedData(overrides: Record<string, any> = {}) {
    const data: Record<string, any> = {
      pid,
      trade_id: 'T-1001',
      order_id: 'PAY20260101000000000002',
      amount: 9.9,
      actual_amount: 9.9,
      receive_address: 'TXyz123',
      token: 'USDT',
      block_transaction_id: '0xabc123',
      status: 2,
      ...overrides,
    }
    const signParams: Record<string, unknown> = {
      pid: data.pid,
      trade_id: data.trade_id,
      order_id: data.order_id,
      amount: Number(data.amount),
      actual_amount: Number(data.actual_amount),
      receive_address: data.receive_address || '',
      token: data.token || '',
      block_transaction_id: data.block_transaction_id || '',
      status: Number(data.status),
    }
    data.signature = await epusdtSign(signParams, secretKey)
    return data
  }

  it('marks the payment successful for a valid signed callback', async () => {
    const { env, db } = setup()
    const out = await handleEpusdtNotify(env, await signedData())
    expect(out.ok).toBe(true)
    expect(db.payments[0].status).toBe('success')
    expect(db.payments[0].provider_ref).toBe('T-1001')
    expect(db.orders[0].status).toBe('paid')
  })

  it('rejects wrong signature, wrong pid, non-paid status and amount tampering', async () => {
    const { env, db } = setup()
    const badSign = await signedData()
    badSign.signature = 'f'.repeat(64)
    expect((await handleEpusdtNotify(env, badSign)).ok).toBe(false)

    const wrongPid = await signedData({ pid: '9999' })
    expect((await handleEpusdtNotify(env, wrongPid)).ok).toBe(false)

    const notPaid = await signedData({ status: 1 })
    expect((await handleEpusdtNotify(env, notPaid)).ok).toBe(false)

    const tampered = await signedData()
    tampered.amount = 0.01
    expect((await handleEpusdtNotify(env, tampered)).ok).toBe(false)
    expect(db.payments[0].status).toBe('pending')
  })
})

// ------------------------------------------------------------------ manual payment display
describe('manual payment result', () => {
  function manualRow(overrides: Record<string, any> = {}) {
    return {
      id: 7,
      payment_no: 'PAY20260101000000000007',
      order_id: 70,
      order_no: 'DJ20260101000000000007',
      channel_id: 1,
      provider_type: 'manual',
      channel_type: 'manual',
      interaction_mode: 'redirect',
      amount: 990,
      fee_amount: 0,
      currency: 'CNY',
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
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
      paid_at: null,
      expires_at: null,
      callback_at: null,
      ...overrides,
    }
  }

  it('exposes the configured manual instruction and QR image to buyers', () => {
    const out = serializePaymentResult(manualRow(), '人工收款', {
      config_json: JSON.stringify({ remark: ' 请转账到支付宝 test@example.com，备注订单号  ', qr_image: '/uploads/media/pay.png' }),
    })
    expect(out.manual_instruction).toBe('请转账到支付宝 test@example.com，备注订单号')
    expect(out.manual_qr_image).toBe('/uploads/media/pay.png')
  })

  it('accepts HTTPS QR images and drops unsafe or empty values', () => {
    const https = serializePaymentResult(manualRow(), '人工收款', {
      config_json: JSON.stringify({ remark: '联系微信 shop', qr_image: 'https://cdn.example.com/pay.png' }),
    })
    expect(https.manual_qr_image).toBe('https://cdn.example.com/pay.png')

    const unsafe = serializePaymentResult(manualRow(), '人工收款', {
      config_json: JSON.stringify({ qr_image: 'javascript:alert(1)' }),
    })
    expect(unsafe.manual_qr_image).toBe('')

    const protocolRelative = serializePaymentResult(manualRow(), '人工收款', {
      config_json: JSON.stringify({ qr_image: '//evil.example/pay.png' }),
    })
    expect(protocolRelative.manual_qr_image).toBe('')

    const missing = serializePaymentResult(manualRow(), '人工收款', null)
    expect(missing.manual_instruction).toBe('')
    expect(missing.manual_qr_image).toBe('')
  })

  it('does not attach manual display fields to online providers', () => {
    const out = serializePaymentResult(manualRow({ provider_type: 'perpay' }), 'PerPay', {
      config_json: JSON.stringify({ remark: 'secret', qr_image: '/uploads/pay.png' }),
    })
    expect(out).not.toHaveProperty('manual_instruction')
    expect(out).not.toHaveProperty('manual_qr_image')
  })
})

// ------------------------------------------------------------------ perpay
describe('perpay native api', () => {
  // 32 字节 base64url 密钥（PerPay 业务网站 API 密钥格式），与 docs/signature-vectors.md 的 webhook 示例同款
  const vectorSecret = 'ERERERERERERERERERERERERERERERERERERERERERE'
  const vectorClientId = 'client_test_01'
  const vectorOrderId = '6f1c2c1e-8a6e-4f0e-9a59-2f3c1b7d9e01'

  function signWithNode(secret: string, material: string): string {
    return createHmac('sha256', Buffer.from(secret, 'base64url')).update(material, 'utf8').digest('hex')
  }

  function validSnapshot(overrides: Record<string, any> = {}) {
    return {
      order_id: vectorOrderId,
      merchant_order_no: 'PAY20260101000000000003',
      currency: 'CNY',
      requested_amount_cents: 990,
      payable_amount_cents: 993,
      received_amount_cents: null,
      version: 1,
      checkout: {
        status: 'OPEN',
        checkout_url: `http://127.0.0.1:6190/checkout/pct1_${'A'.repeat(43)}`,
        expires_at: '2026-01-01T00:15:00.000Z',
      },
      payment: { status: 'UNPAID', basis: 'NONE' },
      refund: { status: 'NONE' },
      ...overrides,
    }
  }

  it('signs POST requests with the 8-line PERPAY-HMAC-SHA256 material', async () => {
    const nonce = 'paWlpaWlpaWlpaWlpaWlpaWlpaWlpaWlpaWlpaWlpaU'
    const body = '{"amount":"10.00","note":"收款\\u0000"}'
    const headers = await perpaySignHeaders(
      vectorSecret,
      vectorClientId,
      'POST',
      '/v1/orders/%E6%94%B6%E6%AC%BE?note=%E6%B5%8B%E8%AF%95&order_id=A-1',
      body,
      1786708800000,
      nonce,
    )
    // 正文摘要与 docs/signature-vectors.md 的 body_sha256 一致
    expect(await sha256Hex(body)).toBe('67b98328e54aece93728c2bfc3d9a295018f66b820dca03f434dbbf4efdba851')
    const material = [
      'PERPAY-HMAC-SHA256',
      'v1',
      'POST',
      '/v1/orders/%E6%94%B6%E6%AC%BE?note=%E6%B5%8B%E8%AF%95&order_id=A-1',
      '1786708800',
      nonce,
      vectorClientId,
      '67b98328e54aece93728c2bfc3d9a295018f66b820dca03f434dbbf4efdba851',
    ].join('\n')
    expect(headers['X-PerPay-Client-Id']).toBe('client_test_01')
    expect(headers['X-PerPay-Timestamp']).toBe('1786708800')
    expect(headers['X-PerPay-Nonce']).toBe(nonce)
    expect(headers['X-PerPay-Signature-Version']).toBe('v1')
    expect(headers['X-PerPay-Signature']).toBe(signWithNode(vectorSecret, material))
    expect(headers['Content-Type']).toBe('application/json')
  })

  it('omits Content-Type and uses the empty-body digest for GET requests', async () => {
    const headers = await perpaySignHeaders(vectorSecret, vectorClientId, 'GET', '/api/v1/orders/x', '', 1786708800000, 'n'.repeat(43))
    expect(headers['Content-Type']).toBeUndefined()
    const material = [
      'PERPAY-HMAC-SHA256',
      'v1',
      'GET',
      '/api/v1/orders/x',
      '1786708800',
      'n'.repeat(43),
      'client_test_01',
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    ].join('\n')
    expect(headers['X-PerPay-Signature']).toBe(signWithNode(vectorSecret, material))
  })

  it('rejects malformed credentials before signing', async () => {
    await expect(perpaySignHeaders('short', vectorClientId, 'GET', '/api/v1/orders/x', '')).rejects.toThrow()
    await expect(perpaySignHeaders(vectorSecret, 'x', 'GET', '/api/v1/orders/x', '')).rejects.toThrow()
  })

  it('validates snapshot identity, amount, currency and checkout origin', () => {
    const snap = validatePerpaySnapshot(validSnapshot(), 'http://127.0.0.1:6190', 'PAY20260101000000000003', 990)
    expect(snap).not.toBeNull()
    expect(snap?.checkoutUrl).toBe(`http://127.0.0.1:6190/checkout/pct1_${'A'.repeat(43)}`)
    expect(snap?.payableAmountCents).toBe(993)

    expect(validatePerpaySnapshot(validSnapshot({ merchant_order_no: 'OTHER' }), 'http://127.0.0.1:6190', 'PAY20260101000000000003', 990)).toBeNull()
    expect(validatePerpaySnapshot(validSnapshot({ requested_amount_cents: 991 }), 'http://127.0.0.1:6190', 'PAY20260101000000000003', 990)).toBeNull()
    expect(validatePerpaySnapshot(validSnapshot({ currency: 'USD' }), 'http://127.0.0.1:6190', 'PAY20260101000000000003', 990)).toBeNull()
    expect(validatePerpaySnapshot(validSnapshot({ order_id: 'not-a-uuid' }), 'http://127.0.0.1:6190', 'PAY20260101000000000003', 990)).toBeNull()
    expect(validatePerpaySnapshot(validSnapshot({ payment: { status: 'CONFIRMED' }, received_amount_cents: null }), 'http://127.0.0.1:6190', 'PAY20260101000000000003', 990)).toBeNull()
    const foreign = validSnapshot({ checkout: { status: 'OPEN', checkout_url: `https://evil.example/checkout/pct1_${'A'.repeat(43)}` } })
    expect(validatePerpaySnapshot(foreign, 'http://127.0.0.1:6190', 'PAY20260101000000000003', 990)).toBeNull()
    const badPath = validSnapshot({ checkout: { status: 'OPEN', checkout_url: 'http://127.0.0.1:6190/checkout/other' } })
    expect(validatePerpaySnapshot(badPath, 'http://127.0.0.1:6190', 'PAY20260101000000000003', 990)).toBeNull()
  })

  function setupPerpay() {
    const db = new FakeDB()
    db.channels.push({
      id: 5,
      provider_type: 'perpay',
      config_json: JSON.stringify({ gateway_url: 'http://127.0.0.1:6190', client_id: vectorClientId, api_secret: vectorSecret }),
    })
    db.orders.push({ id: 50, order_no: 'DJ20260101000000000003', status: 'pending_payment', total_amount: 990, paid_amount: 0 })
    db.payments.push({
      id: 60,
      order_id: 50,
      channel_id: 5,
      payment_no: 'PAY20260101000000000003',
      provider_type: 'perpay',
      amount: 990,
      status: 'pending',
      provider_ref: vectorOrderId,
      gateway_order_no: vectorOrderId,
      provider_payload_json: JSON.stringify({ gateway: 'perpay', merchant_order_no: 'PAY20260101000000000003', version: 1 }),
    })
    return { db, env: makeEnv(db), payment: db.payments[0] as any }
  }

  function mockPerpayFetch(order: Record<string, any>, status = 200) {
    const calls: Array<{ url: string; init: RequestInit }> = []
    const fetchMock = vi.fn(async (input: any, init: any) => {
      calls.push({ url: String(input), init })
      return new Response(JSON.stringify({ data: order }), { status, headers: { 'Content-Type': 'application/json' } })
    })
    vi.stubGlobal('fetch', fetchMock)
    return { calls, fetchMock }
  }

  it('stays pending while PerPay reports UNPAID, then marks paid on CONFIRMED', async () => {
    const { db, env, payment } = setupPerpay()
    const unpaid = mockPerpayFetch(validSnapshot({ payment: { status: 'UNPAID', basis: 'NONE' } }))
    expect(await capturePayment(env, payment)).toBe(false)
    expect(db.payments[0].status).toBe('pending')
    expect(db.orders[0].status).toBe('pending_payment')
    expect(unpaid.calls[0].url).toBe(`http://127.0.0.1:6190/api/v1/orders/${vectorOrderId}`)
    expect(unpaid.calls[0].init.method).toBe('GET')
    expect((unpaid.calls[0].init.headers as Record<string, string>)['X-PerPay-Client-Id']).toBe(vectorClientId)
    expect((unpaid.calls[0].init.headers as Record<string, string>)['X-PerPay-Signature']).toMatch(/^[0-9a-f]{64}$/)

    const confirmed = mockPerpayFetch(
      validSnapshot({ payment: { status: 'CONFIRMED', basis: 'INFERRED' }, received_amount_cents: 993, version: 2 }),
    )
    expect(await capturePayment(env, payment)).toBe(true)
    expect(confirmed.calls).toHaveLength(1)
    expect(db.payments[0].status).toBe('success')
    expect(db.payments[0].provider_ref).toBe(vectorOrderId)
    expect(db.orders[0].status).toBe('paid')
    vi.unstubAllGlobals()
  })

  it('falls back to merchant order number when no PerPay order id is stored', async () => {
    const { db, env, payment } = setupPerpay()
    payment.gateway_order_no = ''
    payment.provider_ref = ''
    const mock = mockPerpayFetch(validSnapshot({ payment: { status: 'UNPAID', basis: 'NONE' } }))
    expect(await syncPerpayPayment(env, payment)).toBe(false)
    expect(mock.calls[0].url).toBe('http://127.0.0.1:6190/api/v1/orders/by-merchant-no/PAY20260101000000000003')
    vi.unstubAllGlobals()
  })

  it('rejects tampered amount, foreign order id and DISPUTED status', async () => {
    const { db, env, payment } = setupPerpay()
    mockPerpayFetch(validSnapshot({ payment: { status: 'CONFIRMED', basis: 'INFERRED' }, received_amount_cents: 993, requested_amount_cents: 1 }))
    expect(await syncPerpayPayment(env, payment)).toBe(false)
    expect(db.payments[0].status).toBe('pending')

    mockPerpayFetch(validSnapshot({ payment: { status: 'CONFIRMED', basis: 'INFERRED' }, received_amount_cents: 993, order_id: '11111111-1111-4111-8111-111111111111' }))
    expect(await syncPerpayPayment(env, payment)).toBe(false)
    expect(db.payments[0].status).toBe('pending')

    mockPerpayFetch(validSnapshot({ payment: { status: 'DISPUTED', basis: 'INFERRED' }, received_amount_cents: 993 }))
    expect(await syncPerpayPayment(env, payment)).toBe(false)
    expect(db.payments[0].status).toBe('pending')
    expect(db.orders[0].status).toBe('pending_payment')
    vi.unstubAllGlobals()
  })

  it('treats network errors and non-JSON responses as not yet confirmed', async () => {
    const { db, env, payment } = setupPerpay()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('connection refused') }))
    expect(await syncPerpayPayment(env, payment)).toBe(false)
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>bad gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } })))
    expect(await syncPerpayPayment(env, payment)).toBe(false)
    expect(db.payments[0].status).toBe('pending')
    vi.unstubAllGlobals()
  })

  it('refuses to call PerPay when channel config is incomplete or not loopback/HTTPS', async () => {
    const { db, env, payment } = setupPerpay()
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    db.channels[0].config_json = JSON.stringify({ gateway_url: 'http://pay.example.com', client_id: vectorClientId, api_secret: vectorSecret })
    expect(await syncPerpayPayment(env, payment)).toBe(false)
    db.channels[0].config_json = JSON.stringify({ gateway_url: 'http://127.0.0.1:6190', client_id: vectorClientId, api_secret: 'short' })
    expect(await syncPerpayPayment(env, payment)).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
