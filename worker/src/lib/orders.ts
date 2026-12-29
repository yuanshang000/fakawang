import type { Context } from 'hono'
import type { Env } from './core'
import {
  addMinutesIso,
  apiError,
  clientIp,
  fmtMoney,
  genId,
  genOrderNo,
  isEmailValid,
  isExpired,
  jsonParse,
  jsonStringify,
  localeOf,
  nowIso,
} from './core'
import { guestSecret } from './auth'
import { hashGuestPassword } from './crypto'
import { manualStockRemaining } from './catalog'
import { getSiteConfig } from './settings'

export interface OrderRow {
  id: number
  order_no: string
  status: string
  currency: string
  original_amount: number
  discount_amount: number
  total_amount: number
  paid_amount: number
  refunded_amount: number
  guest_email: string
  guest_password_hash: string
  guest_locale: string
  client_ip: string
  expires_at: string | null
  paid_at: string | null
  canceled_at: string | null
  delivered_at: string | null
  created_at: string
  updated_at: string
}

export function orderExpireMinutes(env: Env): number {
  const v = Number(env.ORDER_EXPIRE_MINUTES || 15)
  return Number.isFinite(v) && v > 0 ? v : 15
}

export function serializeOrderItem(row: any): Record<string, any> {
  return {
    id: row.id,
    order_id: row.order_id,
    product_id: row.product_id,
    sku_id: row.sku_id || 0,
    title: jsonParse(row.title_json, {}),
    sku_snapshot: jsonParse(row.sku_snapshot_json, {}),
    tags: jsonParse(row.tags_json, []),
    original_unit_price: fmtMoney(row.original_unit_price),
    unit_price: fmtMoney(row.unit_price),
    quantity: row.quantity,
    original_total_price: fmtMoney(row.original_total_price),
    total_price: fmtMoney(row.total_price),
    coupon_discount_amount: '0.00',
    member_discount_amount: '0.00',
    promotion_discount_amount: '0.00',
    wholesale_discount_amount: '0.00',
    fulfillment_type: row.fulfillment_type,
    manual_form_schema_snapshot: jsonParse(row.manual_form_schema_snapshot_json, {}),
    manual_form_submission: jsonParse(row.manual_form_submission_json, {}),
    instructions: jsonParse(row.instructions_json, {}),
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

export function serializeFulfillment(row: any): Record<string, any> | null {
  if (!row) return null
  const payload = String(row.payload || '')
  return {
    id: row.id,
    order_id: row.order_id,
    type: row.type,
    status: row.status,
    payload,
    payload_line_count: payload ? payload.split('\n').length : 0,
    delivery_data: null,
    delivered_by: row.delivered_by || '',
    delivered_at: row.delivered_at || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

export function serializeOrder(
  row: OrderRow,
  items: any[],
  fulfillment: any | null,
  allowedChannelIds: number[] = [],
  children: any[] = [],
): Record<string, any> {
  return {
    id: row.id,
    order_no: row.order_no,
    status: row.status,
    currency: row.currency,
    original_amount: fmtMoney(row.original_amount),
    discount_amount: fmtMoney(row.discount_amount),
    promotion_discount_amount: '0.00',
    wholesale_discount_amount: '0.00',
    member_discount_amount: '0.00',
    coupon_discount_amount: fmtMoney(row.discount_amount),
    total_amount: fmtMoney(row.total_amount),
    paid_amount: fmtMoney(row.paid_amount),
    online_paid_amount: fmtMoney(row.paid_amount),
    wallet_paid_amount: '0.00',
    refunded_amount: fmtMoney(row.refunded_amount),
    guest_email: row.guest_email,
    client_ip: row.client_ip || '',
    expires_at: row.expires_at || null,
    paid_at: row.paid_at || null,
    canceled_at: row.canceled_at || null,
    delivered_at: row.delivered_at || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    items: items.map(serializeOrderItem),
    fulfillment: serializeFulfillment(fulfillment),
    allowed_payment_channel_ids: allowedChannelIds,
    children,
    refund_records: [],
  }
}

export async function loadOrderItems(env: Env, orderId: number): Promise<any[]> {
  const res = await env.DB.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC').bind(orderId).all()
  return (res.results || []) as any[]
}

export async function loadFulfillment(env: Env, orderId: number): Promise<any | null> {
  return await env.DB.prepare('SELECT * FROM fulfillments WHERE order_id = ?').bind(orderId).first<any>()
}

/** 订单内商品允许的支付渠道交集（未限制时返回 []） */
export async function computeAllowedChannels(env: Env, items: any[]): Promise<number[]> {
  const productIds = Array.from(new Set(items.map((i) => Number(i.product_id))))
  if (productIds.length === 0) return []
  const ph = productIds.map(() => '?').join(',')
  const res = await env.DB.prepare(`SELECT id, payment_channel_ids_json FROM products WHERE id IN (${ph})`)
    .bind(...productIds)
    .all()
  let intersection: number[] | null = null
  for (const row of (res.results || []) as any[]) {
    const ids = jsonParse<number[]>(row.payment_channel_ids_json, []).map(Number).filter((n) => Number.isFinite(n) && n > 0)
    if (ids.length === 0) continue
    const set = new Set(ids)
    if (intersection === null) intersection = Array.from(set)
    else intersection = intersection.filter((id) => set.has(id))
  }
  return intersection || []
}

export async function buildOrderDetail(env: Env, order: OrderRow): Promise<Record<string, any>> {
  const items = await loadOrderItems(env, order.id)
  const fulfillment = await loadFulfillment(env, order.id)
  const allowed = await computeAllowedChannels(env, items)
  return serializeOrder(order, items, fulfillment, allowed)
}

interface PricedLine {
  product: any
  sku: any
  quantity: number
  unitPrice: number
  totalPrice: number
}

export async function priceOrderLines(env: Env, rawItems: unknown): Promise<PricedLine[]> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) throw apiError(400, 'error.order_empty')
  if (rawItems.length > 50) throw apiError(400, 'error.invalid_params')

  // 合并相同的 product_id + sku_id 行，避免重复校验
  const merged = new Map<string, { productId: number; skuId: number; quantity: number }>()
  for (const raw of rawItems as any[]) {
    const productId = Number(raw?.product_id || 0)
    const skuId = Number(raw?.sku_id || 0)
    const quantity = Number(raw?.quantity || 0)
    if (!Number.isInteger(productId) || productId <= 0) throw apiError(400, 'error.order_item_invalid')
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 100000) throw apiError(400, 'error.order_quantity_invalid')
    const key = `${productId}:${skuId > 0 ? skuId : 0}`
    const existing = merged.get(key)
    if (existing) existing.quantity += quantity
    else merged.set(key, { productId, skuId, quantity })
  }

  const lines: PricedLine[] = []
  for (const entry of merged.values()) {
    const product = await env.DB.prepare(
      `SELECT p.* FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.id = ? AND p.is_active = 1 AND p.deleted_at IS NULL AND c.is_active = 1 AND c.deleted_at IS NULL`,
    )
      .bind(entry.productId)
      .first<any>()
    if (!product) throw apiError(400, 'error.order_item_invalid')
    if (product.purchase_type === 'member') throw apiError(400, 'error.order_item_invalid')

    let sku: any = null
    if (entry.skuId > 0) {
      sku = await env.DB.prepare(
        'SELECT * FROM product_skus WHERE id = ? AND product_id = ? AND is_active = 1 AND deleted_at IS NULL',
      )
        .bind(entry.skuId, entry.productId)
        .first<any>()
    } else {
      sku = await env.DB.prepare(
        'SELECT * FROM product_skus WHERE product_id = ? AND is_active = 1 AND deleted_at IS NULL ORDER BY sort_order DESC, id ASC LIMIT 1',
      )
        .bind(entry.productId)
        .first<any>()
    }
    if (!sku) throw apiError(400, 'error.order_item_invalid')

    const quantity = entry.quantity
    const minQty = Number(product.min_purchase_quantity || 0)
    const maxQty = Number(product.max_purchase_quantity || 0)
    if (minQty > 0 && quantity < minQty) throw apiError(400, 'error.order_min_quantity')
    if (maxQty > 0 && quantity > maxQty) throw apiError(400, 'error.order_max_quantity')

    if (product.fulfillment_type === 'auto') {
      const cnt = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM card_secrets WHERE sku_id = ? AND status = 'available'")
        .bind(sku.id)
        .first<{ cnt: number }>()
      if (Number(cnt?.cnt || 0) < quantity) throw apiError(400, 'error.order_stock_insufficient')
    } else {
      const remaining = manualStockRemaining(sku.manual_stock_total, sku.manual_stock_locked, sku.manual_stock_sold)
      if (remaining !== -1 && remaining < quantity) throw apiError(400, 'error.order_stock_insufficient')
    }

    const unitPrice = Number(sku.price_amount || 0)
    lines.push({ product, sku, quantity, unitPrice, totalPrice: unitPrice * quantity })
  }
  return lines
}

export async function previewGuestOrder(env: Env, body: any): Promise<Record<string, any>> {
  const lines = await priceOrderLines(env, body?.items)
  const config = await getSiteConfig(env)
  const currency = String(config.currency || 'CNY')
  let originalTotal = 0
  const items = lines.map((line) => {
    originalTotal += line.totalPrice
    return {
      product_id: line.product.id,
      sku_id: line.sku.id,
      title: jsonParse(line.product.title_json, {}),
      sku_snapshot: {
        sku_code: line.sku.sku_code,
        spec_values: jsonParse(line.sku.spec_values_json, {}),
        image: (jsonParse<string[]>(line.product.images_json, []) || [])[0] || '',
      },
      quantity: line.quantity,
      unit_price: fmtMoney(line.unitPrice),
      original_unit_price: fmtMoney(line.unitPrice),
      total_price: fmtMoney(line.totalPrice),
      original_total_price: fmtMoney(line.totalPrice),
      coupon_discount_amount: '0.00',
      member_discount_amount: '0.00',
      promotion_discount_amount: '0.00',
      wholesale_discount_amount: '0.00',
      fulfillment_type: line.product.fulfillment_type,
      currency,
    }
  })
  return {
    items,
    original_amount: fmtMoney(originalTotal),
    discount_amount: '0.00',
    promotion_discount_amount: '0.00',
    wholesale_discount_amount: '0.00',
    member_discount_amount: '0.00',
    total_amount: fmtMoney(originalTotal),
    currency,
  }
}

export interface CreateOrderInput {
  email?: unknown
  order_password?: unknown
  items?: unknown
  manual_form_data?: unknown
}

export async function createGuestOrder(env: Env, c: Context, body: CreateOrderInput): Promise<OrderRow> {
  const email = String(body.email || '').trim().toLowerCase()
  const password = String(body.order_password || '').trim()
  if (!email) throw apiError(400, 'error.guest_email_required')
  if (!isEmailValid(email)) throw apiError(400, 'error.guest_email_invalid')
  if (!password) throw apiError(400, 'error.guest_password_required')
  if (password.length < 6) throw apiError(400, 'error.guest_password_too_short')
  if (password.length > 256) throw apiError(400, 'error.guest_password_too_short')

  const lines = await priceOrderLines(env, body.items)
  const config = await getSiteConfig(env)
  const currency = String(config.currency || 'CNY')
  const originalTotal = lines.reduce((sum, line) => sum + line.totalPrice, 0)
  const total = originalTotal

  const now = nowIso()
  const orderId = genId()
  const orderNo = genOrderNo()
  const expiresAt = addMinutesIso(orderExpireMinutes(env))
  const passwordHash = await hashGuestPassword(guestSecret(env), email, password)
  const locale = localeOf(c)
  const ip = clientIp(c)
  const manualFormData = body.manual_form_data && typeof body.manual_form_data === 'object' ? (body.manual_form_data as Record<string, any>) : {}

  const db = env.DB
  const stmts: D1PreparedStatement[] = []
  stmts.push(
    db
      .prepare(
        `INSERT INTO orders (id, order_no, status, currency, original_amount, discount_amount, total_amount, guest_email, guest_password_hash, guest_locale, client_ip, expires_at, created_at, updated_at)
         VALUES (?, ?, 'creating', ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(orderId, orderNo, currency, originalTotal, total, email, passwordHash, locale, ip, expiresAt, now, now),
  )

  const guards: Array<{ kind: 'auto' | 'manual'; skuId: number; quantity: number }> = []
  lines.forEach((line, index) => {
    const isAuto = line.product.fulfillment_type === 'auto'
    if (isAuto) {
      stmts.push(
        db
          .prepare(
            `UPDATE card_secrets SET status = 'reserved', order_id = ?, reserved_at = ?, updated_at = ?
             WHERE id IN (SELECT id FROM card_secrets WHERE sku_id = ? AND status = 'available' ORDER BY id LIMIT ?)`,
          )
          .bind(orderId, now, now, line.sku.id, line.quantity),
      )
    } else {
      stmts.push(
        db
          .prepare(
            `UPDATE product_skus SET manual_stock_locked = manual_stock_locked + ?, updated_at = ?
             WHERE id = ? AND (manual_stock_total = -1 OR manual_stock_total - manual_stock_locked - manual_stock_sold >= ?)`,
          )
          .bind(line.quantity, now, line.sku.id, line.quantity),
      )
    }
    guards.push({ kind: isAuto ? 'auto' : 'manual', skuId: line.sku.id, quantity: line.quantity })

    const manualSubmission = manualFormData[String(line.product.id)] || {}
    const images = jsonParse<string[]>(line.product.images_json, []) || []
    stmts.push(
      db
        .prepare(
          `INSERT INTO order_items (order_id, product_id, sku_id, title_json, sku_snapshot_json, tags_json, original_unit_price, unit_price, quantity, original_total_price, total_price, fulfillment_type, manual_form_schema_snapshot_json, manual_form_submission_json, instructions_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          orderId,
          line.product.id,
          line.sku.id,
          line.product.title_json,
          jsonStringify({
            sku_code: line.sku.sku_code,
            spec_values: jsonParse(line.sku.spec_values_json, {}),
            image: images[0] || '',
          }),
          line.product.tags_json,
          line.unitPrice,
          line.unitPrice,
          line.quantity,
          line.totalPrice,
          line.totalPrice,
          isAuto ? 'auto' : 'manual',
          line.product.manual_form_schema_json,
          jsonStringify(manualSubmission),
          line.product.instructions_json,
          now,
          now,
        ),
    )
    void index
  })

  const fulfillmentType = lines.every((l) => l.product.fulfillment_type === 'auto') ? 'auto' : 'manual'
  stmts.push(
    db
      .prepare(`INSERT INTO fulfillments (order_id, type, status, created_at, updated_at) VALUES (?, ?, 'pending', ?, ?)`)
      .bind(orderId, fulfillmentType, now, now),
  )

  const results = await db.batch(stmts)

  let okAll = true
  guards.forEach((g, index) => {
    const res = results[1 + index * 2]
    const changes = Number(res?.meta?.changes ?? 0)
    if (g.kind === 'manual') {
      if (changes !== 1) okAll = false
    } else if (changes !== g.quantity) okAll = false
  })

  if (!okAll) {
    await releaseOrderStock(env, orderId, guards)
    await db.prepare(`UPDATE orders SET status = 'failed', updated_at = ? WHERE id = ? AND status = 'creating'`).bind(nowIso(), orderId).run()
    throw apiError(400, 'error.order_stock_insufficient')
  }

  const finalize = await db
    .prepare(`UPDATE orders SET status = 'pending_payment', updated_at = ? WHERE id = ? AND status = 'creating'`)
    .bind(nowIso(), orderId)
    .run()
  if (Number(finalize.meta?.changes ?? 0) !== 1) {
    await releaseOrderStock(env, orderId, guards)
    throw apiError(500, 'error.internal')
  }

  return {
    id: orderId,
    order_no: orderNo,
    status: 'pending_payment',
    currency,
    original_amount: originalTotal,
    discount_amount: 0,
    total_amount: total,
    paid_amount: 0,
    refunded_amount: 0,
    guest_email: email,
    guest_password_hash: passwordHash,
    guest_locale: locale,
    client_ip: ip,
    expires_at: expiresAt,
    paid_at: null,
    canceled_at: null,
    delivered_at: null,
    created_at: now,
    updated_at: now,
  }
}

async function releaseOrderStock(
  env: Env,
  orderId: number,
  guards: Array<{ kind: 'auto' | 'manual'; skuId: number; quantity: number }>,
): Promise<void> {
  const now = nowIso()
  const stmts: D1PreparedStatement[] = []
  if (guards.some((g) => g.kind === 'auto')) {
    stmts.push(
      env.DB.prepare(
        `UPDATE card_secrets SET status = 'available', order_id = 0, reserved_at = NULL, updated_at = ? WHERE order_id = ? AND status = 'reserved'`,
      ).bind(now, orderId),
    )
  }
  for (const g of guards) {
    if (g.kind === 'manual') {
      stmts.push(
        env.DB.prepare(
          'UPDATE product_skus SET manual_stock_locked = MAX(manual_stock_locked - ?, 0), updated_at = ? WHERE id = ?',
        ).bind(g.quantity, now, g.skuId),
      )
    }
  }
  if (stmts.length > 0) await env.DB.batch(stmts)
}

/** 释放订单占用的库存/卡密（取消或过期时调用） */
export async function releaseReservedStock(env: Env, order: OrderRow): Promise<void> {
  const items = await loadOrderItems(env, order.id)
  const now = nowIso()
  const stmts: D1PreparedStatement[] = [
    env.DB.prepare(
      `UPDATE card_secrets SET status = 'available', order_id = 0, reserved_at = NULL, updated_at = ? WHERE order_id = ? AND status = 'reserved'`,
    ).bind(now, order.id),
  ]
  for (const item of items) {
    if (item.fulfillment_type === 'manual') {
      stmts.push(
        env.DB.prepare(
          'UPDATE product_skus SET manual_stock_locked = MAX(manual_stock_locked - ?, 0), updated_at = ? WHERE id = ?',
        ).bind(item.quantity, now, item.sku_id),
      )
    }
  }
  await env.DB.batch(stmts)
}

/** 待支付订单过期：标记过期并释放库存/卡密，关闭待支付记录 */
export async function expireOrder(env: Env, order: OrderRow, nextStatus: 'expired' | 'canceled' = 'expired'): Promise<boolean> {
  const now = nowIso()
  const res = await env.DB.prepare(
    `UPDATE orders SET status = ?, canceled_at = ?, updated_at = ? WHERE id = ? AND status = 'pending_payment'`,
  )
    .bind(nextStatus, now, now, order.id)
    .run()
  if (Number(res.meta?.changes ?? 0) !== 1) return false
  await releaseReservedStock(env, order)
  await env.DB.prepare(`UPDATE payments SET status = 'expired', updated_at = ? WHERE order_id = ? AND status = 'pending'`)
    .bind(now, order.id)
    .run()
  return true
}

export async function expireIfNeeded(env: Env, order: OrderRow): Promise<OrderRow> {
  if (order.status === 'pending_payment' && isExpired(order.expires_at)) {
    const changed = await expireOrder(env, order, 'expired')
    if (changed) return { ...order, status: 'expired', canceled_at: order.canceled_at || nowIso() }
  }
  return order
}

/**
 * 支付成功后的履约：
 * - 全部商品为自动发货：把已占用卡密标记为 used，写入交付内容，订单状态 delivered；
 * - 含人工交付商品：订单保持 paid，等待管理员在后台交付。
 */
export async function fulfillOrder(env: Env, order: OrderRow): Promise<void> {
  const db = env.DB
  const items = await loadOrderItems(env, order.id)
  const now = nowIso()
  const allAuto = items.length > 0 && items.every((i) => i.fulfillment_type === 'auto')

  if (allAuto) {
    await db
      .prepare(`UPDATE card_secrets SET status = 'used', used_at = ?, updated_at = ? WHERE order_id = ? AND status = 'reserved'`)
      .bind(now, now, order.id)
      .run()
    const secretsRes = await db
      .prepare(`SELECT secret FROM card_secrets WHERE order_id = ? AND status = 'used' ORDER BY id ASC`)
      .bind(order.id)
      .all()
    const payload = ((secretsRes.results || []) as any[]).map((r) => String(r.secret)).join('\n')
    const existing = await loadFulfillment(env, order.id)
    if (existing) {
      await db
        .prepare(
          `UPDATE fulfillments SET type = 'auto', status = 'delivered', payload = ?, delivered_by = 'system', delivered_at = ?, updated_at = ? WHERE order_id = ?`,
        )
        .bind(payload, now, now, order.id)
        .run()
    } else {
      await db
        .prepare(
          `INSERT INTO fulfillments (order_id, type, status, payload, delivered_by, delivered_at, created_at, updated_at) VALUES (?, 'auto', 'delivered', ?, 'system', ?, ?, ?)`,
        )
        .bind(order.id, payload, now, now, now)
        .run()
    }
    await db
      .prepare(`UPDATE orders SET status = 'delivered', delivered_at = ?, updated_at = ? WHERE id = ? AND status IN ('paid', 'pending_payment')`)
      .bind(now, now, order.id)
      .run()
  } else {
    // 人工交付：保持 paid，等待管理员交付
    await db
      .prepare(`UPDATE orders SET status = 'paid', updated_at = ? WHERE id = ? AND status = 'pending_payment'`)
      .bind(now, order.id)
      .run()
  }
}

/**
 * 过期订单到账补发：把订单重新置为已支付，并尝试重新占用已被释放的库存。
 * - 库存仍然充足：按原交付方式立即发货；
 * - 库存已被其它订单占用：订单保持已支付，等待管理员在后台手动交付；
 * - 订单已不是 expired（已被其它入口处理）：返回 not_applicable，不再重复发货。
 * 以 orders.status = 'expired' 的条件更新保证同一订单只补发一次。
 */
export async function settleExpiredOrderPayment(
  env: Env,
  order: OrderRow,
): Promise<'delivered' | 'awaiting_delivery' | 'not_applicable'> {
  const now = nowIso()
  const upd = await env.DB.prepare(
    `UPDATE orders SET status = 'paid', paid_at = ?, paid_amount = total_amount, updated_at = ? WHERE id = ? AND status = 'expired'`,
  )
    .bind(now, now, order.id)
    .run()
  if (Number(upd.meta?.changes ?? 0) !== 1) return 'not_applicable'

  const items = await loadOrderItems(env, order.id)
  const guards: Array<{ kind: 'auto' | 'manual'; skuId: number; quantity: number }> = []
  const stmts: D1PreparedStatement[] = []
  for (const item of items) {
    const quantity = Math.max(0, Number(item.quantity || 0))
    if (quantity === 0) continue
    const skuId = Number(item.sku_id || 0)
    if (item.fulfillment_type === 'auto') {
      stmts.push(
        env.DB.prepare(
          `UPDATE card_secrets SET status = 'reserved', order_id = ?, reserved_at = ?, updated_at = ?
           WHERE id IN (SELECT id FROM card_secrets WHERE sku_id = ? AND status = 'available' ORDER BY id LIMIT ?)`,
        ).bind(order.id, now, now, skuId, quantity),
      )
      guards.push({ kind: 'auto', skuId, quantity })
    } else {
      stmts.push(
        env.DB.prepare(
          `UPDATE product_skus SET manual_stock_locked = manual_stock_locked + ?, updated_at = ?
           WHERE id = ? AND (manual_stock_total = -1 OR manual_stock_total - manual_stock_locked - manual_stock_sold >= ?)`,
        ).bind(quantity, now, skuId, quantity),
      )
      guards.push({ kind: 'manual', skuId, quantity })
    }
  }

  if (stmts.length === 0) return 'awaiting_delivery'
  const results = await env.DB.batch(stmts)
  const applied: Array<{ kind: 'auto' | 'manual'; skuId: number; quantity: number }> = []
  let stockOk = true
  guards.forEach((guard, index) => {
    const changes = Number(results[index]?.meta?.changes ?? 0)
    if (guard.kind === 'auto') {
      if (changes > 0) applied.push({ ...guard, quantity: changes })
      if (changes !== guard.quantity) stockOk = false
    } else if (changes === 1) {
      applied.push(guard)
    } else {
      stockOk = false
    }
  })
  if (!stockOk) {
    // 只回滚本次真正占用的库存，避免误释放其它订单的占用。
    if (applied.length > 0) await releaseOrderStock(env, order.id, applied)
    return 'awaiting_delivery'
  }
  await fulfillOrder(env, { ...order, status: 'paid', paid_at: now })
  return items.length > 0 && items.every((item) => item.fulfillment_type === 'auto') ? 'delivered' : 'awaiting_delivery'
}

/** 管理员手动交付 */
export async function deliverOrderManually(env: Env, order: OrderRow, payload: string, deliveredBy: string): Promise<void> {
  const db = env.DB
  const now = nowIso()
  // 该订单若还预留了自动卡密（混合订单），一并标记已用并附在交付内容之后
  const reserved = await db
    .prepare(`SELECT id, secret FROM card_secrets WHERE order_id = ? AND status = 'reserved' ORDER BY id ASC`)
    .bind(order.id)
    .all()
  const reservedRows = (reserved.results || []) as any[]
  let finalPayload = payload
  if (reservedRows.length > 0) {
    await db
      .prepare(`UPDATE card_secrets SET status = 'used', used_at = ?, updated_at = ? WHERE order_id = ? AND status = 'reserved'`)
      .bind(now, now, order.id)
      .run()
    const autoPayload = reservedRows.map((r) => String(r.secret)).join('\n')
    finalPayload = payload ? `${payload}\n${autoPayload}` : autoPayload
  }
  const existing = await loadFulfillment(env, order.id)
  const type = existing?.type || 'manual'
  if (existing) {
    await db
      .prepare(
        `UPDATE fulfillments SET status = 'delivered', payload = ?, delivered_by = ?, delivered_at = ?, updated_at = ? WHERE order_id = ?`,
      )
      .bind(finalPayload, deliveredBy, now, now, order.id)
      .run()
  } else {
    await db
      .prepare(
        `INSERT INTO fulfillments (order_id, type, status, payload, delivered_by, delivered_at, created_at, updated_at) VALUES (?, ?, 'delivered', ?, ?, ?, ?, ?)`,
      )
      .bind(order.id, type, finalPayload, deliveredBy, now, now, now)
      .run()
  }
  await db
    .prepare(`UPDATE orders SET status = 'delivered', delivered_at = ?, updated_at = ? WHERE id = ? AND status IN ('paid', 'fulfilling', 'partially_delivered')`)
    .bind(now, now, order.id)
    .run()
}

export async function listGuestOrders(
  env: Env,
  creds: { email: string; passwordHash: string },
  opts: { orderNo?: string; page: number; pageSize: number; offset: number },
): Promise<{ items: any[]; total: number }> {
  const where = [`guest_email = ?`, `guest_password_hash = ?`, `status NOT IN ('creating', 'failed')`]
  const binds: any[] = [creds.email, creds.passwordHash]
  if (opts.orderNo && opts.orderNo.trim() !== '') {
    where.push('order_no = ?')
    binds.push(opts.orderNo.trim())
  }
  const whereSql = where.join(' AND ')
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS total FROM orders WHERE ${whereSql}`)
    .bind(...binds)
    .first<{ total: number }>()
  const total = Number(totalRow?.total || 0)
  const res = await env.DB.prepare(`SELECT * FROM orders WHERE ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, opts.pageSize, opts.offset)
    .all()
  const rows = ((res.results || []) as unknown as OrderRow[]).map((r) => r)
  const items: any[] = []
  for (const row of rows) {
    const fresh = await expireIfNeeded(env, row)
    const orderItems = await loadOrderItems(env, fresh.id)
    const fulfillment = await loadFulfillment(env, fresh.id)
    items.push(serializeOrder(fresh, orderItems, fulfillment, []))
  }
  return { items, total }
}

export async function findGuestOrder(
  env: Env,
  orderNo: string,
  creds: { email: string; passwordHash: string },
): Promise<OrderRow | null> {
  const row = await env.DB.prepare(
    `SELECT * FROM orders WHERE order_no = ? AND guest_email = ? AND guest_password_hash = ? AND status NOT IN ('creating', 'failed')`,
  )
    .bind(orderNo, creds.email, creds.passwordHash)
    .first<OrderRow>()
  if (!row) return null
  return await expireIfNeeded(env, row)
}
