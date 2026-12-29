import { Hono } from 'hono'
import type { Context } from 'hono'
import type { Env } from '../lib/core'
import {
  apiError,
  clientIp,
  fmtMoney,
  genBatchNo,
  genPaymentNo,
  jsonParse,
  jsonStringify,
  normalizeSlug,
  nowIso,
  ok,
  okPage,
  parsePagination,
  randomHex,
  slugify,
  toCents,
  addMinutesIso,
  bumpPublicCacheVersion,
} from '../lib/core'
import {
  adminCookieHeader,
  changeAdminPassword,
  createAdminSession,
  destroyAdminSession,
  requireAdmin,
  requireRateLimit,
  requireTurnstile,
  verifyAdminLogin,
  writeAudit,
  type AdminIdentity,
} from '../lib/auth'
import {
  CAPTCHA_CONFIG_KEY,
  CAPTCHA_SCENES,
  DEFAULT_PAYMENT_CHANNEL_KEY,
  getCaptchaConfig,
  getSetting,
  getSiteConfig,
  saveSiteConfig,
  setSetting,
} from '../lib/settings'
import {
  getAdminProduct,
  manualStockRemaining,
  normalizeStockDisplayMode,
  serializeCategory,
  serializePost,
  serializeBanner,
} from '../lib/catalog'
import {
  buildOrderDetail,
  computeAllowedChannels,
  deliverOrderManually,
  expireOrder,
  loadFulfillment,
  loadOrderItems,
  serializeOrder,
  type OrderRow,
} from '../lib/orders'
import {
  applyPaymentSuccess,
  serializePaymentResult,
  syncOrderPerpayPayments,
  type PaymentRow,
} from '../lib/payments'

type AdminContext = { Bindings: Env; Variables: { admin: AdminIdentity } }

export const adminRoutes = new Hono<AdminContext>()

// ---------- helpers ----------

function asString(v: unknown, fallback = ''): string {
  if (v === null || v === undefined) return fallback
  return String(v)
}

function asInt(v: unknown, fallback = 0): number {
  const n = Number(v)
  return Number.isFinite(n) ? Math.trunc(n) : fallback
}

function asBoolInt(v: unknown, fallback = 1): number {
  if (v === undefined || v === null || v === '') return fallback
  if (typeof v === 'boolean') return v ? 1 : 0
  if (typeof v === 'number') return v ? 1 : 0
  const s = String(v).trim().toLowerCase()
  return s === '1' || s === 'true' || s === 'yes' || s === 'on' ? 1 : 0
}

/** 本地化文本：接受 {zh-CN,zh-TW,en-US} 或纯字符串 */
export function readLocalized(input: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  if (input === null || input === undefined) return out
  if (typeof input === 'string') {
    const s = input.trim()
    if (s) {
      out['zh-CN'] = s
      out['zh-TW'] = s
      out['en-US'] = s
    }
    return out
  }
  if (typeof input === 'object') {
    const obj = input as Record<string, unknown>
    for (const k of ['zh-CN', 'zh-TW', 'en-US']) {
      const val = obj[k]
      if (val !== undefined && val !== null) out[k] = String(val).trim()
    }
    // 兼容小写形式 zh-cn / zh-tw / en-us
    for (const [k, v] of Object.entries(obj)) {
      const norm = k.toLowerCase()
      const target = norm === 'zh-cn' ? 'zh-CN' : norm === 'zh-tw' ? 'zh-TW' : norm === 'en-us' ? 'en-US' : ''
      if (target && out[target] === undefined && v !== undefined && v !== null) out[target] = String(v).trim()
    }
  }
  return out
}

function localizedHasText(loc: Record<string, string>): boolean {
  return Object.values(loc).some((v) => String(v || '').trim() !== '')
}

async function readJson(c: Context): Promise<Record<string, any>> {
  const body = await c.req.json().catch(() => ({}))
  return body && typeof body === 'object' && !Array.isArray(body) ? body : {}
}

function parseYuanCents(v: unknown, fallback = 0): number {
  if (v === null || v === undefined || v === '') return fallback
  const cents = toCents(v)
  return cents === null ? fallback : cents
}

function parseIntArray(v: unknown): number[] {
  if (!Array.isArray(v)) return []
  const out: number[] = []
  for (const item of v) {
    const n = Number(item)
    if (Number.isInteger(n) && n > 0 && !out.includes(n)) out.push(n)
  }
  return out
}

function parseStringArray(v: unknown, max = 50): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const item of v) {
    const s = String(item ?? '').trim()
    if (s && !out.includes(s)) out.push(s.slice(0, 500))
    if (out.length >= max) break
  }
  return out
}

function isUniqueError(err: unknown): boolean {
  return /UNIQUE constraint failed/i.test(String((err as any)?.message || err || ''))
}

/**
 * 分类 / 商品 / 公告使用软删除，已删除记录仍占用 slug 的 UNIQUE 索引。
 * 新建或修改 slug 前，把已删除记录中的同名 slug 改为内部占位值，释放该 slug 给新记录使用。
 */
async function releaseDeletedSlug(db: D1Database, table: 'categories' | 'products' | 'posts', slug: string) {
  const placeholder = `__deleted_${Date.now().toString(36)}_${randomHex(4)}_`
  await db
    .prepare(`UPDATE ${table} SET slug = ? || id WHERE slug = ? AND deleted_at IS NOT NULL`)
    .bind(placeholder, slug)
    .run()
}

// ---------- auth ----------

adminRoutes.post('/login', async (c) => {
  const body = await readJson(c)
  const username = asString(body.username).trim()
  const password = asString(body.password)
  await requireRateLimit(c, c.env.DB, `admin-login:${clientIp(c) || 'anon'}`, 15, 60)
  await requireTurnstile(c, body, 'login')
  if (!username || !password) throw apiError(400, 'error.invalid_params')
  const admin = await verifyAdminLogin(c.env, username, password)
  if (!admin) throw apiError(401, 'error.admin_invalid_credentials')
  const session = await createAdminSession(c.env, admin, c)
  c.header('Set-Cookie', adminCookieHeader(session.token))
  await writeAudit(c.env, c, 'admin.login', String(admin.id), username)
  return ok(c, {
    token: session.token,
    user: { id: admin.id, username: admin.username, is_super: true },
    expires_at: new Date(session.expiresAt).toISOString(),
  })
})

adminRoutes.post('/logout', async (c) => {
  await destroyAdminSession(c, c.env)
  c.header('Set-Cookie', adminCookieHeader('', 0))
  return ok(c, { logged_out: true })
})

// ---------- secured sub-app ----------

const secured = new Hono<AdminContext>()
secured.use('*', requireAdmin())
// 后台任何写入成功后递增公共缓存版本，让 sitemap 等边缘缓存立即使用新数据
secured.use('*', async (c, next) => {
  await next()
  const method = c.req.method.toUpperCase()
  if (method !== 'GET' && method !== 'HEAD' && c.res.status < 400) {
    await bumpPublicCacheVersion(c.env)
  }
})

secured.get('/me', async (c) => {
  const identity = c.get('admin')
  return ok(c, { id: identity.admin.id, username: identity.admin.username, is_super: true })
})

secured.post('/change-password', async (c) => {
  const identity = c.get('admin')
  const body = await readJson(c)
  const current = asString(body.current_password)
  const next = asString(body.new_password)
  if (!current || !next) throw apiError(400, 'error.invalid_params')
  if (next.length < 8) throw apiError(400, 'error.admin_password_invalid')
  const changed = await changeAdminPassword(c.env, identity.admin.id, current, next)
  if (!changed) throw apiError(400, 'error.admin_invalid_credentials')
  c.header('Set-Cookie', adminCookieHeader('', 0))
  return ok(c, { changed: true })
})

// ---------- dashboard ----------

secured.get('/stats', async (c) => {
  const db = c.env.DB
  const todayStart = new Date()
  todayStart.setUTCHours(0, 0, 0, 0)
  const todayIso = todayStart.toISOString()
  const scalar = async (sql: string, ...binds: any[]) => {
    const row = await db.prepare(sql).bind(...binds).first<Record<string, any>>()
    return row || {}
  }
  const [products, orders, today, pendingDelivery, pendingPayment, delivered, cards, revenue] = await Promise.all([
    scalar('SELECT COUNT(*) AS c FROM products WHERE deleted_at IS NULL'),
    scalar(`SELECT COUNT(*) AS c FROM orders WHERE status NOT IN ('creating','failed')`),
    scalar(`SELECT COUNT(*) AS c FROM orders WHERE created_at >= ? AND status NOT IN ('creating','failed')`, todayIso),
    scalar(`SELECT COUNT(*) AS c FROM orders WHERE status IN ('paid','fulfilling','partially_delivered')`),
    scalar(`SELECT COUNT(*) AS c FROM orders WHERE status = 'pending_payment'`),
    scalar(`SELECT COUNT(*) AS c FROM orders WHERE status = 'delivered'`),
    scalar(`SELECT COUNT(*) AS c FROM card_secrets WHERE status = 'available'`),
    scalar(`SELECT COALESCE(SUM(paid_amount), 0) AS total FROM orders WHERE paid_at >= ? AND status NOT IN ('creating','failed','canceled','expired')`, todayIso),
  ])
  const recentRes = await db.prepare(
    `SELECT id, order_no, status, total_amount, paid_amount, currency, guest_email, created_at, paid_at FROM orders WHERE status NOT IN ('creating','failed') ORDER BY id DESC LIMIT 8`,
  ).all()
  const recent = ((recentRes.results || []) as any[]).map((r) => ({
    id: r.id,
    order_no: r.order_no,
    status: r.status,
    total_amount: fmtMoney(r.total_amount),
    paid_amount: fmtMoney(r.paid_amount),
    currency: r.currency,
    guest_email: r.guest_email,
    created_at: r.created_at,
    paid_at: r.paid_at || null,
  }))
  return ok(c, {
    product_count: Number(products.c || 0),
    order_count: Number(orders.c || 0),
    today_order_count: Number(today.c || 0),
    pending_delivery_count: Number(pendingDelivery.c || 0),
    pending_payment_count: Number(pendingPayment.c || 0),
    delivered_count: Number(delivered.c || 0),
    available_card_count: Number(cards.c || 0),
    today_revenue: fmtMoney(Number(revenue.total || 0)),
    recent_orders: recent,
  })
})

// ---------- settings ----------

secured.get('/settings', async (c) => {
  const siteConfig = await getSiteConfig(c.env)
  const defaultChannelId = Number((await getSetting<number>(c.env, DEFAULT_PAYMENT_CHANNEL_KEY)) || 0) || 0
  const captcha = await getCaptchaConfig(c.env)
  return ok(c, { site_config: siteConfig, default_payment_channel_id: defaultChannelId, captcha })
})

function sanitizeCaptchaUrl(raw: unknown): string {
  const value = asString(raw).trim()
  if (!value) return ''
  if (value.length > 500) throw apiError(400, 'error.settings_invalid')
  try {
    const u = new URL(value)
    if (u.username || u.password) throw new Error('userinfo')
    if (u.protocol === 'https:') return value
    if (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(u.hostname)) return value
  } catch {
    /* fallthrough */
  }
  throw apiError(400, 'error.settings_invalid')
}

function sanitizeCaptchaConfig(input: any, current: Record<string, any>, env?: Env): Record<string, any> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw apiError(400, 'error.settings_invalid')
  const provider = asString(input.provider).toLowerCase() === 'turnstile' ? 'turnstile' : 'none'
  const curTurnstile = current.turnstile || {}
  const curScenes = current.scenes || {}
  const inScenes = input.scenes && typeof input.scenes === 'object' ? input.scenes : {}
  const scenes: Record<string, boolean> = {}
  for (const scene of CAPTCHA_SCENES) {
    scenes[scene] = inScenes[scene] === undefined ? Boolean(curScenes[scene]) : Boolean(inScenes[scene])
  }
  const inTurnstile = input.turnstile && typeof input.turnstile === 'object' ? input.turnstile : {}
  const siteKey = inTurnstile.site_key === undefined ? asString(curTurnstile.site_key) : asString(inTurnstile.site_key).trim()
  const secretKey = inTurnstile.secret_key === undefined ? asString(curTurnstile.secret_key) : asString(inTurnstile.secret_key).trim()
  if (siteKey.length > 300 || secretKey.length > 300) throw apiError(400, 'error.settings_invalid')
  const scriptUrl = sanitizeCaptchaUrl(inTurnstile.script_url === undefined ? curTurnstile.script_url : inTurnstile.script_url)
  const verifyUrl = sanitizeCaptchaUrl(inTurnstile.verify_url === undefined ? curTurnstile.verify_url : inTurnstile.verify_url)
  const hasSiteKey = Boolean(siteKey || String(env?.TURNSTILE_SITE_KEY || '').trim())
  const hasSecretKey = Boolean(secretKey || String(env?.TURNSTILE_SECRET_KEY || '').trim())
  if (provider === 'turnstile' && Object.values(scenes).some(Boolean) && (!hasSiteKey || !hasSecretKey)) {
    // 已开启 Turnstile 但没有 Site Key / Secret Key（站内和环境变量都没有）会让对应操作全部失败，直接拒绝保存。
    throw apiError(400, 'error.settings_invalid')
  }
  return {
    provider,
    scenes,
    turnstile: { site_key: siteKey, secret_key: secretKey, script_url: scriptUrl, verify_url: verifyUrl },
  }
}

secured.put('/settings', async (c) => {
  const body = await readJson(c)
  if (body.site_config !== undefined) {
    if (!body.site_config || typeof body.site_config !== 'object' || Array.isArray(body.site_config)) {
      throw apiError(400, 'error.settings_invalid')
    }
    await saveSiteConfig(c.env, body.site_config)
  }
  if (body.default_payment_channel_id !== undefined) {
    const id = Math.max(0, asInt(body.default_payment_channel_id, 0))
    await setSetting(c.env, DEFAULT_PAYMENT_CHANNEL_KEY, id)
  }
  if (body.captcha !== undefined) {
    const current = await getCaptchaConfig(c.env)
    await setSetting(c.env, CAPTCHA_CONFIG_KEY, sanitizeCaptchaConfig(body.captcha, current, c.env))
  }
  await writeAudit(c.env, c, 'settings.update', 'site_config', '')
  const siteConfig = await getSiteConfig(c.env)
  const defaultChannelId = Number((await getSetting<number>(c.env, DEFAULT_PAYMENT_CHANNEL_KEY)) || 0) || 0
  const captcha = await getCaptchaConfig(c.env)
  return ok(c, { site_config: siteConfig, default_payment_channel_id: defaultChannelId, captcha })
})

// ---------- categories ----------

function serializeAdminCategory(row: any): Record<string, any> {
  return {
    id: row.id,
    parent_id: row.parent_id || 0,
    slug: row.slug,
    name: jsonParse(row.name_json, {}),
    icon: row.icon || '',
    sort_order: row.sort_order || 0,
    is_active: Boolean(row.is_active),
    product_count: Number(row.product_count || 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

secured.get('/categories', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.deleted_at IS NULL) AS product_count
     FROM categories c WHERE c.deleted_at IS NULL ORDER BY c.sort_order DESC, c.id ASC`,
  ).all()
  return ok(c, ((res.results || []) as any[]).map(serializeAdminCategory))
})

secured.post('/categories', async (c) => {
  const body = await readJson(c)
  const name = readLocalized(body.name)
  if (!localizedHasText(name)) throw apiError(400, 'error.name_required')
  const slug = normalizeSlug(body.slug) || slugify(name['en-US'] || name['zh-CN'] || '')
  if (!slug) throw apiError(400, 'error.slug_required')
  const dup = await c.env.DB.prepare('SELECT id FROM categories WHERE slug = ? AND deleted_at IS NULL').bind(slug).first()
  if (dup) throw apiError(400, 'error.slug_exists')
  await releaseDeletedSlug(c.env.DB, 'categories', slug)
  const now = nowIso()
  const res = await c.env.DB.prepare(
    `INSERT INTO categories (parent_id, slug, name_json, icon, sort_order, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(asInt(body.parent_id, 0), slug, jsonStringify(name), asString(body.icon).slice(0, 500), asInt(body.sort_order, 0), asBoolInt(body.is_active, 1), now, now)
    .run()
  await writeAudit(c.env, c, 'category.create', slug, '')
  const row = await c.env.DB.prepare('SELECT * FROM categories WHERE id = ?').bind(res.meta?.last_row_id).first()
  return ok(c, serializeAdminCategory(row))
})

secured.put('/categories/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const row = await c.env.DB.prepare('SELECT * FROM categories WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!row) throw apiError(404, 'error.category_not_found')
  const body = await readJson(c)
  const name = body.name !== undefined ? readLocalized(body.name) : jsonParse(row.name_json, {})
  if (!localizedHasText(name)) throw apiError(400, 'error.name_required')
  const slug = body.slug !== undefined ? normalizeSlug(body.slug) : row.slug
  if (!slug) throw apiError(400, 'error.slug_required')
  if (slug !== row.slug) {
    const dup = await c.env.DB.prepare('SELECT id FROM categories WHERE slug = ? AND id <> ? AND deleted_at IS NULL').bind(slug, id).first()
    if (dup) throw apiError(400, 'error.slug_exists')
    await releaseDeletedSlug(c.env.DB, 'categories', slug)
  }
  let parentId = body.parent_id !== undefined ? asInt(body.parent_id, 0) : row.parent_id
  if (parentId === id) parentId = 0
  await c.env.DB.prepare(
    `UPDATE categories SET parent_id = ?, slug = ?, name_json = ?, icon = ?, sort_order = ?, is_active = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(
      parentId,
      slug,
      jsonStringify(name),
      body.icon !== undefined ? asString(body.icon).slice(0, 500) : row.icon,
      body.sort_order !== undefined ? asInt(body.sort_order, 0) : row.sort_order,
      body.is_active !== undefined ? asBoolInt(body.is_active, 1) : row.is_active,
      nowIso(),
      id,
    )
    .run()
  await writeAudit(c.env, c, 'category.update', slug, '')
  const fresh = await c.env.DB.prepare('SELECT * FROM categories WHERE id = ?').bind(id).first()
  return ok(c, serializeAdminCategory(fresh))
})

secured.patch('/categories/:id/active', async (c) => {
  const id = asInt(c.req.param('id'))
  const body = await readJson(c)
  const res = await c.env.DB.prepare('UPDATE categories SET is_active = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL')
    .bind(asBoolInt(body.is_active, 1), nowIso(), id)
    .run()
  if (Number(res.meta?.changes ?? 0) !== 1) throw apiError(404, 'error.category_not_found')
  await writeAudit(c.env, c, 'category.toggle', String(id), '')
  return ok(c, { id, is_active: Boolean(asBoolInt(body.is_active, 1)) })
})

secured.delete('/categories/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const row = await c.env.DB.prepare('SELECT * FROM categories WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!row) throw apiError(404, 'error.category_not_found')
  const cnt = await c.env.DB.prepare('SELECT COUNT(*) AS c FROM products WHERE category_id = ? AND deleted_at IS NULL').bind(id).first<{ c: number }>()
  if (Number(cnt?.c || 0) > 0) throw apiError(400, 'error.category_has_products')
  const child = await c.env.DB.prepare('SELECT id FROM categories WHERE parent_id = ? AND deleted_at IS NULL LIMIT 1').bind(id).first()
  if (child) throw apiError(400, 'error.category_has_products')
  await c.env.DB.prepare('UPDATE categories SET deleted_at = ?, is_active = 0, updated_at = ? WHERE id = ?').bind(nowIso(), nowIso(), id).run()
  await writeAudit(c.env, c, 'category.delete', row.slug, '')
  return ok(c, { deleted: true })
})

// ---------- products ----------

interface NormalizedSku {
  id: number
  sku_code: string
  spec_values: Record<string, any>
  price_amount: number
  manual_stock_total: number
  is_active: number
  sort_order: number
}

function normalizeSkusInput(raw: unknown, fallbackPrice: number, fallbackStock: number): NormalizedSku[] {
  const out: NormalizedSku[] = []
  const list = Array.isArray(raw) ? raw : []
  const seenCodes = new Set<string>()
  list.forEach((item: any, idx: number) => {
    if (!item || typeof item !== 'object') return
    let code = asString(item.sku_code).trim().toLowerCase()
    if (!code) code = list.length === 1 ? 'default' : `sku-${idx + 1}`
    if (seenCodes.has(code)) code = `${code}-${idx + 1}`
    seenCodes.add(code)
    const spec = item.spec_values && typeof item.spec_values === 'object' && !Array.isArray(item.spec_values) ? item.spec_values : {}
    out.push({
      id: asInt(item.id, 0),
      sku_code: code.slice(0, 64),
      spec_values: spec,
      price_amount: Math.max(0, parseYuanCents(item.price_amount, fallbackPrice)),
      manual_stock_total: item.manual_stock_total !== undefined ? Math.max(-1, asInt(item.manual_stock_total, fallbackStock)) : fallbackStock,
      is_active: asBoolInt(item.is_active, 1),
      sort_order: asInt(item.sort_order, 0),
    })
  })
  return out
}

function normalizeProductBody(body: Record<string, any>, isCreate: boolean) {
  const title = readLocalized(body.title)
  if (isCreate && !localizedHasText(title)) throw apiError(400, 'error.name_required')
  const slug = normalizeSlug(body.slug) || (localizedHasText(title) ? slugify(title['en-US'] || title['zh-CN'] || '') : '')
  if (isCreate && !slug) throw apiError(400, 'error.slug_required')
  const fallbackPrice = Math.max(0, parseYuanCents(body.price_amount, 0))
  const fallbackStock = body.manual_stock_total !== undefined ? Math.max(-1, asInt(body.manual_stock_total, 0)) : 0
  const skus = normalizeSkusInput(body.skus, fallbackPrice, fallbackStock)
  return {
    category_id: asInt(body.category_id, 0),
    slug,
    seo_meta_json: jsonStringify(body.seo_meta && typeof body.seo_meta === 'object' ? body.seo_meta : {}),
    title_json: jsonStringify(title),
    description_json: jsonStringify(readLocalized(body.description)),
    content_json: jsonStringify(readLocalized(body.content)),
    instructions_json: jsonStringify(readLocalized(body.instructions)),
    images_json: jsonStringify(parseStringArray(body.images, 20)),
    tags_json: jsonStringify(parseStringArray(body.tags, 30)),
    purchase_type: 'guest',
    min_purchase_quantity: Math.max(0, asInt(body.min_purchase_quantity, 0)),
    max_purchase_quantity: Math.max(0, asInt(body.max_purchase_quantity, 0)),
    stock_display_mode: normalizeStockDisplayMode(body.stock_display_mode),
    fulfillment_type: body.fulfillment_type === 'auto' ? 'auto' : 'manual',
    manual_form_schema_json: jsonStringify(
      body.manual_form_schema && typeof body.manual_form_schema === 'object' ? body.manual_form_schema : { fields: [] },
    ),
    payment_channel_ids_json: jsonStringify(parseIntArray(body.payment_channel_ids)),
    is_active: asBoolInt(body.is_active, 1),
    sort_order: asInt(body.sort_order, 0),
    skus,
    price_amount: skus.length > 0 ? skus[0].price_amount : fallbackPrice,
  }
}

secured.get('/products', async (c) => {
  const { page, pageSize, offset } = parsePagination(c)
  const where: string[] = ['p.deleted_at IS NULL']
  const binds: any[] = []
  const search = (c.req.query('search') || '').trim()
  if (search) {
    const kw = `%${search}%`
    where.push('(p.slug LIKE ? OR p.title_json LIKE ?)')
    binds.push(kw, kw)
  }
  const categoryId = asInt(c.req.query('category_id'), 0)
  if (categoryId > 0) {
    where.push('p.category_id = ?')
    binds.push(categoryId)
  }
  const activeParam = c.req.query('is_active')
  if (activeParam === '0' || activeParam === '1') {
    where.push('p.is_active = ?')
    binds.push(Number(activeParam))
  }
  const whereSql = where.join(' AND ')
  const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM products p WHERE ${whereSql}`).bind(...binds).first<{ total: number }>()
  const total = Number(totalRow?.total || 0)
  const res = await c.env.DB.prepare(`SELECT p.id FROM products p WHERE ${whereSql} ORDER BY p.sort_order DESC, p.id DESC LIMIT ? OFFSET ?`)
    .bind(...binds, pageSize, offset)
    .all()
  const ids = ((res.results || []) as any[]).map((r) => Number(r.id))
  const items: any[] = []
  for (const id of ids) {
    const p = await getAdminProduct(c.env, id)
    if (p) items.push(p)
  }
  return okPage(c, items, page, pageSize, total)
})

secured.get('/products/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const product = await getAdminProduct(c.env, id)
  if (!product) throw apiError(404, 'error.product_not_found')
  return ok(c, product)
})

secured.post('/products', async (c) => {
  const body = await readJson(c)
  const data = normalizeProductBody(body, true)
  const dup = await c.env.DB.prepare('SELECT id FROM products WHERE slug = ? AND deleted_at IS NULL').bind(data.slug).first()
  if (dup) throw apiError(400, 'error.slug_exists')
  await releaseDeletedSlug(c.env.DB, 'products', data.slug)
  const now = nowIso()
  const db = c.env.DB
  const skus = data.skus.length > 0 ? data.skus : normalizeSkusInput([{ sku_code: 'default', price_amount: body.price_amount, manual_stock_total: body.manual_stock_total }], 0, 0)
  const price = skus.length > 0 ? skus[0].price_amount : data.price_amount
  const stmts: D1PreparedStatement[] = []
  // 显式生成 id 以便同批次插入 SKU
  const productId = Date.now() * 4096 + Math.floor(Math.random() * 4096)
  stmts.push(
    db
      .prepare(
        `INSERT INTO products (id, category_id, slug, seo_meta_json, title_json, description_json, content_json, instructions_json, price_amount, images_json, tags_json, purchase_type, min_purchase_quantity, max_purchase_quantity, stock_display_mode, fulfillment_type, manual_form_schema_json, payment_channel_ids_json, is_active, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        productId,
        data.category_id,
        data.slug,
        data.seo_meta_json,
        data.title_json,
        data.description_json,
        data.content_json,
        data.instructions_json,
        price,
        data.images_json,
        data.tags_json,
        data.purchase_type,
        data.min_purchase_quantity,
        data.max_purchase_quantity,
        data.stock_display_mode,
        data.fulfillment_type,
        data.manual_form_schema_json,
        data.payment_channel_ids_json,
        data.is_active,
        data.sort_order,
        now,
        now,
      ),
  )
  skus.forEach((s, idx) => {
    stmts.push(
      db
        .prepare(
          `INSERT INTO product_skus (product_id, sku_code, spec_values_json, price_amount, manual_stock_total, is_active, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(productId, s.sku_code, jsonStringify(s.spec_values), s.price_amount, s.manual_stock_total, s.is_active, s.sort_order || skus.length - idx, now, now),
    )
  })
  try {
    await db.batch(stmts)
  } catch (err) {
    if (isUniqueError(err)) throw apiError(400, 'error.slug_exists')
    throw err
  }
  await writeAudit(c.env, c, 'product.create', data.slug, '')
  return ok(c, await getAdminProduct(c.env, productId))
})

secured.put('/products/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const db = c.env.DB
  const existing = await db.prepare('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!existing) throw apiError(404, 'error.product_not_found')
  const body = await readJson(c)
  const data = normalizeProductBody({ ...JSON.parse(jsonStringify({
    category_id: existing.category_id,
    slug: existing.slug,
    title: jsonParse(existing.title_json, {}),
    description: jsonParse(existing.description_json, {}),
    content: jsonParse(existing.content_json, {}),
    instructions: jsonParse(existing.instructions_json, {}),
    images: jsonParse(existing.images_json, []),
    tags: jsonParse(existing.tags_json, []),
    min_purchase_quantity: existing.min_purchase_quantity,
    max_purchase_quantity: existing.max_purchase_quantity,
    stock_display_mode: existing.stock_display_mode,
    fulfillment_type: existing.fulfillment_type,
    manual_form_schema: jsonParse(existing.manual_form_schema_json, { fields: [] }),
    payment_channel_ids: jsonParse(existing.payment_channel_ids_json, []),
    is_active: existing.is_active,
    sort_order: existing.sort_order,
    price_amount: fmtMoney(existing.price_amount),
  })), ...body }, false)
  if (!data.slug) throw apiError(400, 'error.slug_required')
  if (data.slug !== existing.slug) {
    const dup = await db.prepare('SELECT id FROM products WHERE slug = ? AND id <> ? AND deleted_at IS NULL').bind(data.slug, id).first()
    if (dup) throw apiError(400, 'error.slug_exists')
    await releaseDeletedSlug(db, 'products', data.slug)
  }
  const now = nowIso()
  const existingSkusRes = await db.prepare('SELECT id FROM product_skus WHERE product_id = ? AND deleted_at IS NULL').bind(id).all()
  const existingSkuIds = ((existingSkusRes.results || []) as any[]).map((r) => Number(r.id))
  const incoming = data.skus
  const keepIds = new Set(incoming.filter((s) => s.id > 0 && existingSkuIds.includes(s.id)).map((s) => s.id))
  const price = incoming.length > 0 && incoming[0].price_amount !== undefined
    ? (keepIds.size > 0 || incoming.length > 0 ? Math.max(0, parseYuanCents(body.skus?.[0]?.price_amount, parseYuanCents(body.price_amount, existing.price_amount))) : existing.price_amount)
    : existing.price_amount
  const stmts: D1PreparedStatement[] = []
  stmts.push(
    db
      .prepare(
        `UPDATE products SET category_id = ?, slug = ?, seo_meta_json = ?, title_json = ?, description_json = ?, content_json = ?, instructions_json = ?, price_amount = ?, images_json = ?, tags_json = ?, min_purchase_quantity = ?, max_purchase_quantity = ?, stock_display_mode = ?, fulfillment_type = ?, manual_form_schema_json = ?, payment_channel_ids_json = ?, is_active = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
      )
      .bind(
        data.category_id,
        data.slug,
        data.seo_meta_json,
        data.title_json,
        data.description_json,
        data.content_json,
        data.instructions_json,
        price,
        data.images_json,
        data.tags_json,
        data.min_purchase_quantity,
        data.max_purchase_quantity,
        data.stock_display_mode,
        data.fulfillment_type,
        data.manual_form_schema_json,
        data.payment_channel_ids_json,
        data.is_active,
        data.sort_order,
        now,
        id,
      ),
  )
  const removed = existingSkuIds.filter((sid) => !keepIds.has(sid))
  for (const sid of removed) {
    stmts.push(
      db.prepare('UPDATE product_skus SET is_active = 0, deleted_at = ?, updated_at = ? WHERE id = ?').bind(now, now, sid),
    )
  }
  for (const s of incoming) {
    if (s.id > 0 && existingSkuIds.includes(s.id)) {
      stmts.push(
        db
          .prepare(
            `UPDATE product_skus SET sku_code = ?, spec_values_json = ?, price_amount = ?, manual_stock_total = ?, is_active = ?, sort_order = ?, updated_at = ? WHERE id = ? AND product_id = ?`,
          )
          .bind(s.sku_code, jsonStringify(s.spec_values), s.price_amount, s.manual_stock_total, s.is_active, s.sort_order, now, s.id, id),
      )
    } else {
      stmts.push(
        db
          .prepare(
            `INSERT INTO product_skus (product_id, sku_code, spec_values_json, price_amount, manual_stock_total, is_active, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(id, s.sku_code, jsonStringify(s.spec_values), s.price_amount, s.manual_stock_total, s.is_active, s.sort_order, now, now),
      )
    }
  }
  // 若一个 SKU 都没有，补一个默认 SKU，保证商品可下单
  if (incoming.length === 0 && existingSkuIds.length === 0) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO product_skus (product_id, sku_code, spec_values_json, price_amount, manual_stock_total, is_active, sort_order, created_at, updated_at) VALUES (?, 'default', '{}', ?, 0, 1, 0, ?, ?)`,
        )
        .bind(id, price, now, now),
    )
  }
  try {
    await db.batch(stmts)
  } catch (err) {
    if (isUniqueError(err)) throw apiError(400, 'error.slug_exists')
    throw err
  }
  await writeAudit(c.env, c, 'product.update', data.slug, '')
  return ok(c, await getAdminProduct(c.env, id))
})

secured.patch('/products/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const body = await readJson(c)
  const row = await c.env.DB.prepare('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!row) throw apiError(404, 'error.product_not_found')
  await c.env.DB.prepare('UPDATE products SET is_active = ?, sort_order = ?, category_id = ?, updated_at = ? WHERE id = ?')
    .bind(
      body.is_active !== undefined ? asBoolInt(body.is_active, 1) : row.is_active,
      body.sort_order !== undefined ? asInt(body.sort_order, 0) : row.sort_order,
      body.category_id !== undefined ? asInt(body.category_id, 0) : row.category_id,
      nowIso(),
      id,
    )
    .run()
  await writeAudit(c.env, c, 'product.patch', String(id), '')
  return ok(c, await getAdminProduct(c.env, id))
})

secured.delete('/products/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const row = await c.env.DB.prepare('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!row) throw apiError(404, 'error.product_not_found')
  const now = nowIso()
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE products SET deleted_at = ?, is_active = 0, updated_at = ? WHERE id = ?').bind(now, now, id),
    c.env.DB.prepare('UPDATE product_skus SET deleted_at = ?, is_active = 0, updated_at = ? WHERE product_id = ? AND deleted_at IS NULL').bind(now, now, id),
  ])
  await writeAudit(c.env, c, 'product.delete', row.slug, '')
  return ok(c, { deleted: true })
})

// ---------- card secrets ----------

secured.get('/card-secrets', async (c) => {
  const { page, pageSize, offset } = parsePagination(c)
  const where: string[] = ['1 = 1']
  const binds: any[] = []
  const productId = asInt(c.req.query('product_id'), 0)
  if (productId > 0) {
    where.push('cs.product_id = ?')
    binds.push(productId)
  }
  const skuId = asInt(c.req.query('sku_id'), 0)
  if (skuId > 0) {
    where.push('cs.sku_id = ?')
    binds.push(skuId)
  }
  const status = (c.req.query('status') || '').trim()
  if (status) {
    where.push('cs.status = ?')
    binds.push(status)
  }
  const batchId = asInt(c.req.query('batch_id'), 0)
  if (batchId > 0) {
    where.push('cs.batch_id = ?')
    binds.push(batchId)
  }
  const whereSql = where.join(' AND ')
  const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM card_secrets cs WHERE ${whereSql}`).bind(...binds).first<{ total: number }>()
  const total = Number(totalRow?.total || 0)
  const res = await c.env.DB.prepare(
    `SELECT cs.*, p.title_json AS product_title_json, s.sku_code AS sku_code, b.batch_no AS batch_no
     FROM card_secrets cs
     LEFT JOIN products p ON p.id = cs.product_id
     LEFT JOIN product_skus s ON s.id = cs.sku_id
     LEFT JOIN card_secret_batches b ON b.id = cs.batch_id
     WHERE ${whereSql} ORDER BY cs.id DESC LIMIT ? OFFSET ?`,
  )
    .bind(...binds, pageSize, offset)
    .all()
  const items = ((res.results || []) as any[]).map((r) => ({
    id: r.id,
    product_id: r.product_id,
    sku_id: r.sku_id,
    sku_code: r.sku_code || '',
    product_title: jsonParse(r.product_title_json, {}),
    batch_id: r.batch_id,
    batch_no: r.batch_no || '',
    secret: r.secret,
    status: r.status,
    order_id: r.order_id || 0,
    reserved_at: r.reserved_at || null,
    used_at: r.used_at || null,
    created_at: r.created_at,
  }))
  return okPage(c, items, page, pageSize, total)
})

secured.get('/card-secret-batches', async (c) => {
  const { page, pageSize, offset } = parsePagination(c)
  const where: string[] = ['1 = 1']
  const binds: any[] = []
  const skuId = asInt(c.req.query('sku_id'), 0)
  if (skuId > 0) {
    where.push('b.sku_id = ?')
    binds.push(skuId)
  }
  const productId = asInt(c.req.query('product_id'), 0)
  if (productId > 0) {
    where.push('b.product_id = ?')
    binds.push(productId)
  }
  const whereSql = where.join(' AND ')
  const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM card_secret_batches b WHERE ${whereSql}`).bind(...binds).first<{ total: number }>()
  const total = Number(totalRow?.total || 0)
  const res = await c.env.DB.prepare(
    `SELECT b.*, p.title_json AS product_title_json, s.sku_code AS sku_code,
       (SELECT COUNT(*) FROM card_secrets cs WHERE cs.batch_id = b.id AND cs.status = 'available') AS available_count,
       (SELECT COUNT(*) FROM card_secrets cs WHERE cs.batch_id = b.id AND cs.status = 'used') AS used_count
     FROM card_secret_batches b
     LEFT JOIN products p ON p.id = b.product_id
     LEFT JOIN product_skus s ON s.id = b.sku_id
     WHERE ${whereSql} ORDER BY b.id DESC LIMIT ? OFFSET ?`,
  )
    .bind(...binds, pageSize, offset)
    .all()
  const items = ((res.results || []) as any[]).map((r) => ({
    id: r.id,
    product_id: r.product_id,
    sku_id: r.sku_id,
    sku_code: r.sku_code || '',
    product_title: jsonParse(r.product_title_json, {}),
    batch_no: r.batch_no,
    source: r.source,
    total_count: r.total_count,
    available_count: Number(r.available_count || 0),
    used_count: Number(r.used_count || 0),
    note: r.note || '',
    created_by: r.created_by || '',
    created_at: r.created_at,
  }))
  return okPage(c, items, page, pageSize, total)
})

secured.post('/card-secrets/import', async (c) => {
  const identity = c.get('admin')
  const body = await readJson(c)
  const skuId = asInt(body.sku_id, 0)
  if (skuId <= 0) throw apiError(400, 'error.sku_not_found')
  const sku = await c.env.DB.prepare('SELECT * FROM product_skus WHERE id = ? AND deleted_at IS NULL').bind(skuId).first<any>()
  if (!sku) throw apiError(400, 'error.sku_not_found')
  let lines: string[] = []
  if (Array.isArray(body.secrets)) lines = body.secrets.map((s: any) => String(s ?? ''))
  else lines = String(body.secrets ?? '').split(/\r?\n/)
  lines = lines.map((s) => s.trim()).filter((s) => s.length > 0).map((s) => s.slice(0, 2000))
  if (lines.length === 0) throw apiError(400, 'error.secrets_empty')
  if (lines.length > 5000) lines = lines.slice(0, 5000)
  const now = nowIso()
  const batchNo = genBatchNo()
  const res = await c.env.DB.prepare(
    `INSERT INTO card_secret_batches (product_id, sku_id, batch_no, source, total_count, note, created_by, created_at, updated_at) VALUES (?, ?, ?, 'manual', ?, ?, ?, ?, ?)`,
  )
    .bind(sku.product_id, skuId, batchNo, lines.length, asString(body.note).slice(0, 200), identity.admin.username, now, now)
    .run()
  const batchId = Number(res.meta?.last_row_id || 0)
  const CHUNK = 50
  for (let i = 0; i < lines.length; i += CHUNK) {
    const stmts: D1PreparedStatement[] = []
    for (const secret of lines.slice(i, i + CHUNK)) {
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO card_secrets (product_id, sku_id, batch_id, secret, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'available', ?, ?)`,
        ).bind(sku.product_id, skuId, batchId, secret, now, now),
      )
    }
    await c.env.DB.batch(stmts)
  }
  await writeAudit(c.env, c, 'card_secret.import', batchNo, `count=${lines.length}`)
  return ok(c, { batch_id: batchId, batch_no: batchNo, imported: lines.length })
})

secured.delete('/card-secrets/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const res = await c.env.DB.prepare(`DELETE FROM card_secrets WHERE id = ? AND status = 'available'`).bind(id).run()
  if (Number(res.meta?.changes ?? 0) !== 1) throw apiError(400, 'error.invalid_params')
  await writeAudit(c.env, c, 'card_secret.delete', String(id), '')
  return ok(c, { deleted: true })
})

secured.post('/card-secrets/batch-delete', async (c) => {
  const body = await readJson(c)
  const ids = parseIntArray(body.ids).slice(0, 500)
  let deleted = 0
  for (const id of ids) {
    const res = await c.env.DB.prepare(`DELETE FROM card_secrets WHERE id = ? AND status = 'available'`).bind(id).run()
    deleted += Number(res.meta?.changes ?? 0)
  }
  await writeAudit(c.env, c, 'card_secret.batch_delete', '', `deleted=${deleted}`)
  return ok(c, { deleted })
})

// ---------- orders ----------

secured.get('/orders', async (c) => {
  const { page, pageSize, offset } = parsePagination(c)
  const where: string[] = [`status NOT IN ('creating','failed')`]
  const binds: any[] = []
  const status = (c.req.query('status') || '').trim()
  if (status) {
    where.push('status = ?')
    binds.push(status)
  }
  const orderNo = (c.req.query('order_no') || '').trim()
  if (orderNo) {
    where.push('order_no LIKE ?')
    binds.push(`%${orderNo}%`)
  }
  const email = (c.req.query('email') || '').trim().toLowerCase()
  if (email) {
    where.push('guest_email LIKE ?')
    binds.push(`%${email}%`)
  }
  const whereSql = where.join(' AND ')
  const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM orders WHERE ${whereSql}`).bind(...binds).first<{ total: number }>()
  const total = Number(totalRow?.total || 0)
  const res = await c.env.DB.prepare(`SELECT * FROM orders WHERE ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .bind(...binds, pageSize, offset)
    .all()
  const rows = (res.results || []) as unknown as OrderRow[]
  const items: any[] = []
  for (const row of rows) {
    const orderItems = await loadOrderItems(c.env, row.id)
    const fulfillment = await loadFulfillment(c.env, row.id)
    items.push(serializeOrder(row, orderItems, fulfillment, []))
  }
  return okPage(c, items, page, pageSize, total)
})

async function adminOrderDetail(env: Env, order: OrderRow): Promise<Record<string, any>> {
  const detail = await buildOrderDetail(env, order)
  const payRes = await env.DB.prepare(
    `SELECT p.*, ch.name AS channel_name FROM payments p LEFT JOIN payment_channels ch ON ch.id = p.channel_id WHERE p.order_id = ? ORDER BY p.id DESC`,
  )
    .bind(order.id)
    .all()
  detail.payments = ((payRes.results || []) as any[]).map((p) => ({
    ...serializePaymentResult(p as PaymentRow, p.channel_name || ''),
    provider_payload: jsonParse(p.provider_payload_json, {}),
    paid_at: p.paid_at || null,
    created_at: p.created_at,
  }))
  return detail
}

secured.get('/orders/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  if (!order) throw apiError(404, 'error.order_not_found')
  const fresh = order.status === 'pending_payment' && order.expires_at && new Date(order.expires_at).getTime() <= Date.now()
    ? ((await expireOrder(c.env, order, 'expired')), await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()) as OrderRow
    : order
  return ok(c, await adminOrderDetail(c.env, fresh))
})

secured.post('/orders/:id/mark-paid', async (c) => {
  const identity = c.get('admin')
  const id = asInt(c.req.param('id'))
  const body = await readJson(c)
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  if (!order) throw apiError(404, 'error.order_not_found')
  // 已过期订单同样允许补单：买家在订单过期后才付款时，由管理员确认收款并触发补发货。
  const latePayment = order.status === 'expired'
  if (order.status !== 'pending_payment' && !latePayment) throw apiError(400, 'error.order_not_payable')
  if (!latePayment && order.expires_at && new Date(order.expires_at).getTime() <= Date.now()) {
    await expireOrder(c.env, order, 'expired')
    throw apiError(400, 'error.order_expired')
  }
  const now = nowIso()
  let payment = await c.env.DB.prepare(
    latePayment
      ? `SELECT * FROM payments WHERE order_id = ? AND status IN ('pending', 'expired') ORDER BY id DESC LIMIT 1`
      : `SELECT * FROM payments WHERE order_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1`,
  )
    .bind(order.id)
    .first<PaymentRow>()
  if (!payment) {
    const paymentNo = genPaymentNo()
    const expiresAt = order.expires_at || addMinutesIso(60)
    const ins = await c.env.DB.prepare(
      `INSERT INTO payments (payment_no, order_id, order_no, channel_id, provider_type, channel_type, interaction_mode, amount, fee_amount, currency, status, created_at, updated_at, expires_at)
       VALUES (?, ?, ?, 0, 'manual', 'manual', 'redirect', ?, 0, ?, 'pending', ?, ?, ?)`,
    )
      .bind(paymentNo, order.id, order.order_no, order.total_amount, order.currency, now, now, expiresAt)
      .run()
    payment = await c.env.DB.prepare('SELECT * FROM payments WHERE id = ?').bind(ins.meta?.last_row_id).first<PaymentRow>()
  }
  if (!payment) throw apiError(500, 'error.internal')
  const applied = await applyPaymentSuccess(
    c.env,
    payment,
    { gateway: 'manual', operator: identity.admin.username, note: asString(body.note).slice(0, 200) },
    `admin-${identity.admin.username}`,
    // 过期补单：支付记录已被置为 expired，仍允许入账并补发货。
    { allowExpiredPayment: latePayment },
  )
  await writeAudit(c.env, c, 'order.mark_paid', order.order_no, applied ? 'applied' : 'already_processed')
  const fresh = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  return ok(c, await adminOrderDetail(c.env, fresh || order))
})

/**
 * 按订单主动查单（目前支持 PerPay）：只查询该订单自己的支付记录，
 * 不会按金额去匹配其它订单，避免把同金额的另一笔待支付订单当成这笔。
 */
secured.post('/orders/:id/sync-payment', async (c) => {
  const id = asInt(c.req.param('id'))
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  if (!order) throw apiError(404, 'error.order_not_found')
  if (order.status !== 'pending_payment' && order.status !== 'expired') throw apiError(400, 'error.order_not_payable')
  const confirmed = await syncOrderPerpayPayments(c.env, order)
  await writeAudit(c.env, c, 'order.sync_payment', order.order_no, confirmed ? 'confirmed' : 'not_confirmed')
  const fresh = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  return ok(c, await adminOrderDetail(c.env, fresh || order))
})

secured.post('/orders/:id/deliver', async (c) => {
  const identity = c.get('admin')
  const id = asInt(c.req.param('id'))
  const body = await readJson(c)
  const payload = asString(body.payload).trim()
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  if (!order) throw apiError(404, 'error.order_not_found')
  if (!['paid', 'fulfilling', 'partially_delivered'].includes(order.status)) throw apiError(400, 'error.order_not_deliverable')
  if (!payload) throw apiError(400, 'error.invalid_params')
  await deliverOrderManually(c.env, order, payload.slice(0, 20000), identity.admin.username)
  await writeAudit(c.env, c, 'order.deliver', order.order_no, '')
  const fresh = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  return ok(c, await adminOrderDetail(c.env, fresh || order))
})

secured.post('/orders/:id/cancel', async (c) => {
  const id = asInt(c.req.param('id'))
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  if (!order) throw apiError(404, 'error.order_not_found')
  if (order.status !== 'pending_payment') throw apiError(400, 'error.order_not_payable')
  await expireOrder(c.env, order, 'canceled')
  await writeAudit(c.env, c, 'order.cancel', order.order_no, '')
  const fresh = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  return ok(c, await adminOrderDetail(c.env, fresh || order))
})

// ---------- payment channels ----------

const PROVIDER_TYPES = ['manual', 'epay', 'epusdt', 'paypal', 'okpay', 'perpay']

function serializeAdminChannel(row: any): Record<string, any> {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon || '',
    provider_type: row.provider_type,
    channel_type: row.channel_type,
    interaction_mode: row.interaction_mode || 'redirect',
    fee_rate: String(row.fee_rate ?? '0'),
    fixed_fee: fmtMoney(row.fixed_fee),
    min_amount: fmtMoney(row.min_amount),
    max_amount: fmtMoney(row.max_amount),
    hide_amount_out_range: Boolean(row.hide_amount_out_range),
    config: jsonParse(row.config_json, {}),
    is_active: Boolean(row.is_active),
    sort_order: row.sort_order || 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

function readChannelBody(body: Record<string, any>, existing?: any) {
  const name = body.name !== undefined ? asString(body.name).trim() : asString(existing?.name)
  if (!name) throw apiError(400, 'error.name_required')
  const provider = body.provider_type !== undefined ? asString(body.provider_type).trim().toLowerCase() : asString(existing?.provider_type)
  if (!PROVIDER_TYPES.includes(provider)) throw apiError(400, 'error.invalid_params')
  let config: any = {}
  if (body.config !== undefined) {
    if (typeof body.config === 'string') config = jsonParse(body.config, {})
    else if (body.config && typeof body.config === 'object') config = body.config
  } else {
    config = jsonParse(existing?.config_json, {})
  }
  const mode = body.interaction_mode !== undefined ? asString(body.interaction_mode).trim() : asString(existing?.interaction_mode, 'redirect')
  return {
    name: name.slice(0, 100),
    icon: body.icon !== undefined ? asString(body.icon).slice(0, 500) : asString(existing?.icon),
    provider_type: provider,
    channel_type: body.channel_type !== undefined ? asString(body.channel_type).trim().slice(0, 50) : asString(existing?.channel_type, provider === 'manual' ? 'manual' : ''),
    interaction_mode: ['redirect', 'qr', 'page', 'wap'].includes(mode) ? mode : 'redirect',
    fee_rate: body.fee_rate !== undefined ? asString(body.fee_rate).trim() || '0' : asString(existing?.fee_rate, '0'),
    fixed_fee: body.fixed_fee !== undefined ? Math.max(0, parseYuanCents(body.fixed_fee, 0)) : Number(existing?.fixed_fee || 0),
    min_amount: body.min_amount !== undefined ? Math.max(0, parseYuanCents(body.min_amount, 0)) : Number(existing?.min_amount || 0),
    max_amount: body.max_amount !== undefined ? Math.max(0, parseYuanCents(body.max_amount, 0)) : Number(existing?.max_amount || 0),
    hide_amount_out_range: body.hide_amount_out_range !== undefined ? asBoolInt(body.hide_amount_out_range, 0) : Number(existing?.hide_amount_out_range || 0),
    config_json: jsonStringify(config),
    is_active: body.is_active !== undefined ? asBoolInt(body.is_active, 1) : existing ? Number(existing.is_active) : 1,
    sort_order: body.sort_order !== undefined ? asInt(body.sort_order, 0) : Number(existing?.sort_order || 0),
  }
}

secured.get('/payment-channels', async (c) => {
  const res = await c.env.DB.prepare('SELECT * FROM payment_channels ORDER BY sort_order DESC, id ASC').all()
  return ok(c, ((res.results || []) as any[]).map(serializeAdminChannel))
})

secured.post('/payment-channels', async (c) => {
  const body = await readJson(c)
  const data = readChannelBody(body)
  const now = nowIso()
  const res = await c.env.DB.prepare(
    `INSERT INTO payment_channels (name, icon, provider_type, channel_type, interaction_mode, fee_rate, fixed_fee, min_amount, max_amount, hide_amount_out_range, config_json, is_active, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      data.name,
      data.icon,
      data.provider_type,
      data.channel_type || (data.provider_type === 'manual' ? 'manual' : data.provider_type),
      data.interaction_mode,
      data.fee_rate,
      data.fixed_fee,
      data.min_amount,
      data.max_amount,
      data.hide_amount_out_range,
      data.config_json,
      data.is_active,
      data.sort_order,
      now,
      now,
    )
    .run()
  await writeAudit(c.env, c, 'channel.create', data.name, '')
  const row = await c.env.DB.prepare('SELECT * FROM payment_channels WHERE id = ?').bind(res.meta?.last_row_id).first()
  return ok(c, serializeAdminChannel(row))
})

secured.put('/payment-channels/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const existing = await c.env.DB.prepare('SELECT * FROM payment_channels WHERE id = ?').bind(id).first<any>()
  if (!existing) throw apiError(404, 'error.channel_not_found')
  const body = await readJson(c)
  const data = readChannelBody(body, existing)
  await c.env.DB.prepare(
    `UPDATE payment_channels SET name = ?, icon = ?, provider_type = ?, channel_type = ?, interaction_mode = ?, fee_rate = ?, fixed_fee = ?, min_amount = ?, max_amount = ?, hide_amount_out_range = ?, config_json = ?, is_active = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(
      data.name,
      data.icon,
      data.provider_type,
      data.channel_type || (data.provider_type === 'manual' ? 'manual' : data.provider_type),
      data.interaction_mode,
      data.fee_rate,
      data.fixed_fee,
      data.min_amount,
      data.max_amount,
      data.hide_amount_out_range,
      data.config_json,
      data.is_active,
      data.sort_order,
      nowIso(),
      id,
    )
    .run()
  await writeAudit(c.env, c, 'channel.update', data.name, '')
  const row = await c.env.DB.prepare('SELECT * FROM payment_channels WHERE id = ?').bind(id).first()
  return ok(c, serializeAdminChannel(row))
})

secured.delete('/payment-channels/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const existing = await c.env.DB.prepare('SELECT * FROM payment_channels WHERE id = ?').bind(id).first<any>()
  if (!existing) throw apiError(404, 'error.channel_not_found')
  // 已被支付记录引用的渠道只停用，不物理删除，保留历史记录可读性
  const used = await c.env.DB.prepare('SELECT 1 AS x FROM payments WHERE channel_id = ? LIMIT 1').bind(id).first()
  if (used) {
    await c.env.DB.prepare('UPDATE payment_channels SET is_active = 0, updated_at = ? WHERE id = ?').bind(nowIso(), id).run()
    await writeAudit(c.env, c, 'channel.disable', String(id), '')
    return ok(c, { deleted: false, disabled: true })
  }
  await c.env.DB.prepare('DELETE FROM payment_channels WHERE id = ?').bind(id).run()
  await writeAudit(c.env, c, 'channel.delete', String(id), '')
  return ok(c, { deleted: true })
})

// ---------- posts ----------

function serializeAdminPost(row: any): Record<string, any> {
  return {
    ...serializePost(row),
    category_id: row.category_id || 0,
    thumbnail: row.thumbnail || '',
    is_published: Boolean(row.is_published),
    sort_order: row.sort_order || 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

secured.get('/posts', async (c) => {
  const { page, pageSize, offset } = parsePagination(c)
  const where: string[] = ['deleted_at IS NULL', "type = 'notice'"]
  const binds: any[] = []
  const search = (c.req.query('search') || '').trim()
  if (search) {
    const kw = `%${search}%`
    where.push('(slug LIKE ? OR title_json LIKE ?)')
    binds.push(kw, kw)
  }
  const whereSql = where.join(' AND ')
  const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM posts WHERE ${whereSql}`).bind(...binds).first<{ total: number }>()
  const total = Number(totalRow?.total || 0)
  const res = await c.env.DB.prepare(`SELECT * FROM posts WHERE ${whereSql} ORDER BY COALESCE(NULLIF(published_at, ''), created_at) DESC, sort_order DESC, id DESC LIMIT ? OFFSET ?`)
    .bind(...binds, pageSize, offset)
    .all()
  return okPage(c, ((res.results || []) as any[]).map(serializeAdminPost), page, pageSize, total)
})

secured.get('/posts/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const row = await c.env.DB.prepare('SELECT * FROM posts WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!row) throw apiError(404, 'error.post_not_found')
  return ok(c, serializeAdminPost(row))
})

secured.post('/posts', async (c) => {
  const body = await readJson(c)
  const title = readLocalized(body.title)
  if (!localizedHasText(title)) throw apiError(400, 'error.name_required')
  const type = 'notice'
  const slug = normalizeSlug(body.slug) || slugify(title['en-US'] || title['zh-CN'] || '') || `notice-${Date.now()}`
  const dup = await c.env.DB.prepare('SELECT id FROM posts WHERE slug = ? AND deleted_at IS NULL').bind(slug).first()
  if (dup) throw apiError(400, 'error.slug_exists')
  await releaseDeletedSlug(c.env.DB, 'posts', slug)
  const now = nowIso()
  const published = asBoolInt(body.is_published, 1)
  const res = await c.env.DB.prepare(
    `INSERT INTO posts (category_id, slug, type, title_json, summary_json, content_json, thumbnail, is_published, published_at, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      asInt(body.category_id, 0),
      slug,
      type,
      jsonStringify(title),
      jsonStringify(readLocalized(body.summary)),
      jsonStringify(readLocalized(body.content)),
      asString(body.thumbnail).slice(0, 1000),
      published,
      body.published_at ? asString(body.published_at) : published ? now : null,
      asInt(body.sort_order, 0),
      now,
      now,
    )
    .run()
  await writeAudit(c.env, c, 'post.create', slug, '')
  const row = await c.env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(res.meta?.last_row_id).first()
  return ok(c, serializeAdminPost(row))
})

secured.put('/posts/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const row = await c.env.DB.prepare('SELECT * FROM posts WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!row) throw apiError(404, 'error.post_not_found')
  const body = await readJson(c)
  const title = body.title !== undefined ? readLocalized(body.title) : jsonParse(row.title_json, {})
  if (!localizedHasText(title)) throw apiError(400, 'error.name_required')
  const slug = body.slug !== undefined ? normalizeSlug(body.slug) : row.slug
  if (!slug) throw apiError(400, 'error.slug_required')
  if (slug !== row.slug) {
    const dup = await c.env.DB.prepare('SELECT id FROM posts WHERE slug = ? AND id <> ? AND deleted_at IS NULL').bind(slug, id).first()
    if (dup) throw apiError(400, 'error.slug_exists')
    await releaseDeletedSlug(c.env.DB, 'posts', slug)
  }
  const published = body.is_published !== undefined ? asBoolInt(body.is_published, 1) : Number(row.is_published)
  await c.env.DB.prepare(
    `UPDATE posts SET category_id = ?, slug = ?, type = ?, title_json = ?, summary_json = ?, content_json = ?, thumbnail = ?, is_published = ?, published_at = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(
      body.category_id !== undefined ? asInt(body.category_id, 0) : row.category_id,
      slug,
      'notice',
      jsonStringify(title),
      body.summary !== undefined ? jsonStringify(readLocalized(body.summary)) : row.summary_json,
      body.content !== undefined ? jsonStringify(readLocalized(body.content)) : row.content_json,
      body.thumbnail !== undefined ? asString(body.thumbnail).slice(0, 1000) : row.thumbnail,
      published,
      body.published_at !== undefined ? asString(body.published_at) || null : row.published_at || (published ? nowIso() : null),
      body.sort_order !== undefined ? asInt(body.sort_order, 0) : row.sort_order,
      nowIso(),
      id,
    )
    .run()
  await writeAudit(c.env, c, 'post.update', slug, '')
  const fresh = await c.env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first()
  return ok(c, serializeAdminPost(fresh))
})

secured.delete('/posts/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const row = await c.env.DB.prepare('SELECT * FROM posts WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!row) throw apiError(404, 'error.post_not_found')
  await c.env.DB.prepare('UPDATE posts SET deleted_at = ?, is_published = 0, updated_at = ? WHERE id = ?').bind(nowIso(), nowIso(), id).run()
  await writeAudit(c.env, c, 'post.delete', row.slug, '')
  return ok(c, { deleted: true })
})

secured.get('/post-categories', async (c) => {
  const res = await c.env.DB.prepare('SELECT * FROM post_categories ORDER BY sort_order DESC, id ASC').all()
  return ok(c, ((res.results || []) as any[]).map((r) => ({
    id: r.id,
    parent_id: r.parent_id || 0,
    slug: r.slug,
    name: jsonParse(r.name_json, {}),
    icon: r.icon || '',
    sort_order: r.sort_order || 0,
    is_active: Boolean(r.is_active),
  })))
})

secured.post('/post-categories', async (c) => {
  const body = await readJson(c)
  const name = readLocalized(body.name)
  if (!localizedHasText(name)) throw apiError(400, 'error.name_required')
  const slug = normalizeSlug(body.slug) || slugify(name['en-US'] || name['zh-CN'] || '')
  if (!slug) throw apiError(400, 'error.slug_required')
  const dup = await c.env.DB.prepare('SELECT id FROM post_categories WHERE slug = ?').bind(slug).first()
  if (dup) throw apiError(400, 'error.slug_exists')
  const now = nowIso()
  const res = await c.env.DB.prepare(
    'INSERT INTO post_categories (parent_id, slug, name_json, icon, sort_order, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(asInt(body.parent_id, 0), slug, jsonStringify(name), asString(body.icon).slice(0, 500), asInt(body.sort_order, 0), asBoolInt(body.is_active, 1), now, now)
    .run()
  return ok(c, { id: res.meta?.last_row_id, slug })
})

secured.delete('/post-categories/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  await c.env.DB.prepare('DELETE FROM post_categories WHERE id = ?').bind(id).run()
  return ok(c, { deleted: true })
})

// ---------- banners ----------

function serializeAdminBanner(row: any): Record<string, any> {
  return {
    ...serializeBanner(row),
    is_active: Boolean(row.is_active),
    sort_order: row.sort_order || 0,
    start_at: row.start_at || null,
    end_at: row.end_at || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

secured.get('/banners', async (c) => {
  const position = (c.req.query('position') || '').trim()
  const where = ['deleted_at IS NULL']
  const binds: any[] = []
  if (position) {
    where.push('position = ?')
    binds.push(position)
  }
  const res = await c.env.DB.prepare(`SELECT * FROM banners WHERE ${where.join(' AND ')} ORDER BY position ASC, sort_order DESC, id DESC`)
    .bind(...binds)
    .all()
  return ok(c, ((res.results || []) as any[]).map(serializeAdminBanner))
})

secured.post('/banners', async (c) => {
  const body = await readJson(c)
  const now = nowIso()
  const res = await c.env.DB.prepare(
    `INSERT INTO banners (position, title_json, subtitle_json, image, mobile_image, link_type, link_value, open_in_new_tab, sort_order, is_active, start_at, end_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      asString(body.position, 'home_hero').trim() || 'home_hero',
      jsonStringify(readLocalized(body.title)),
      jsonStringify(readLocalized(body.subtitle)),
      asString(body.image).slice(0, 1000),
      asString(body.mobile_image).slice(0, 1000),
      ['none', 'url', 'product', 'category', 'post'].includes(asString(body.link_type)) ? asString(body.link_type) : 'none',
      asString(body.link_value).slice(0, 1000),
      asBoolInt(body.open_in_new_tab, 0),
      asInt(body.sort_order, 0),
      asBoolInt(body.is_active, 1),
      body.start_at ? asString(body.start_at) : null,
      body.end_at ? asString(body.end_at) : null,
      now,
      now,
    )
    .run()
  await writeAudit(c.env, c, 'banner.create', String(res.meta?.last_row_id || ''), '')
  const row = await c.env.DB.prepare('SELECT * FROM banners WHERE id = ?').bind(res.meta?.last_row_id).first()
  return ok(c, serializeAdminBanner(row))
})

secured.put('/banners/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const row = await c.env.DB.prepare('SELECT * FROM banners WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!row) throw apiError(404, 'error.banner_not_found')
  const body = await readJson(c)
  await c.env.DB.prepare(
    `UPDATE banners SET position = ?, title_json = ?, subtitle_json = ?, image = ?, mobile_image = ?, link_type = ?, link_value = ?, open_in_new_tab = ?, sort_order = ?, is_active = ?, start_at = ?, end_at = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(
      body.position !== undefined ? asString(body.position).trim() || 'home_hero' : row.position,
      body.title !== undefined ? jsonStringify(readLocalized(body.title)) : row.title_json,
      body.subtitle !== undefined ? jsonStringify(readLocalized(body.subtitle)) : row.subtitle_json,
      body.image !== undefined ? asString(body.image).slice(0, 1000) : row.image,
      body.mobile_image !== undefined ? asString(body.mobile_image).slice(0, 1000) : row.mobile_image,
      body.link_type !== undefined && ['none', 'url', 'product', 'category', 'post'].includes(asString(body.link_type)) ? asString(body.link_type) : row.link_type,
      body.link_value !== undefined ? asString(body.link_value).slice(0, 1000) : row.link_value,
      body.open_in_new_tab !== undefined ? asBoolInt(body.open_in_new_tab, 0) : row.open_in_new_tab,
      body.sort_order !== undefined ? asInt(body.sort_order, 0) : row.sort_order,
      body.is_active !== undefined ? asBoolInt(body.is_active, 1) : row.is_active,
      body.start_at !== undefined ? asString(body.start_at) || null : row.start_at,
      body.end_at !== undefined ? asString(body.end_at) || null : row.end_at,
      nowIso(),
      id,
    )
    .run()
  await writeAudit(c.env, c, 'banner.update', String(id), '')
  const fresh = await c.env.DB.prepare('SELECT * FROM banners WHERE id = ?').bind(id).first()
  return ok(c, serializeAdminBanner(fresh))
})

secured.delete('/banners/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const row = await c.env.DB.prepare('SELECT * FROM banners WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!row) throw apiError(404, 'error.banner_not_found')
  await c.env.DB.prepare('UPDATE banners SET deleted_at = ?, is_active = 0, updated_at = ? WHERE id = ?').bind(nowIso(), nowIso(), id).run()
  await writeAudit(c.env, c, 'banner.delete', String(id), '')
  return ok(c, { deleted: true })
})

// ---------- media (R2) ----------

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const ALLOWED_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/avif': '.avif',
  'image/x-icon': '.ico',
  'image/vnd.microsoft.icon': '.ico',
}

secured.get('/media', async (c) => {
  const { page, pageSize, offset } = parsePagination(c)
  const totalRow = await c.env.DB.prepare('SELECT COUNT(*) AS total FROM media').first<{ total: number }>()
  const total = Number(totalRow?.total || 0)
  const res = await c.env.DB.prepare('SELECT * FROM media ORDER BY id DESC LIMIT ? OFFSET ?').bind(pageSize, offset).all()
  return okPage(c, (res.results || []) as any[], page, pageSize, total)
})

secured.post('/upload', async (c) => {
  const identity = c.get('admin')
  let form: FormData
  try {
    form = await c.req.formData()
  } catch {
    throw apiError(400, 'error.invalid_params')
  }
  const file = form.get('file')
  if (!file || typeof file === 'string') throw apiError(400, 'error.invalid_params')
  const upload = file as File
  if (upload.size <= 0) throw apiError(400, 'error.invalid_params')
  if (upload.size > MAX_UPLOAD_BYTES) throw apiError(400, 'error.upload_too_large')
  const mime = String(upload.type || '').toLowerCase()
  const ext = ALLOWED_MIME[mime]
  if (!ext) throw apiError(400, 'error.upload_invalid_type')
  const now = new Date()
  const key = `media/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomHex(10)}${ext}`
  const bytes = new Uint8Array(await upload.arrayBuffer())
  await c.env.BUCKET.put(key, bytes, {
    httpMetadata: { contentType: mime, cacheControl: 'public, max-age=31536000, immutable' },
  })
  const url = `/uploads/${key}`
  const originalName = String((upload as any).name || `upload${ext}`).slice(0, 200)
  const res = await c.env.DB.prepare('INSERT INTO media (filename, url, mime_type, size, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(originalName, url, mime, upload.size, nowIso())
    .run()
  await writeAudit(c.env, c, 'media.upload', key, `${upload.size} bytes by ${identity.admin.username}`)
  const row = await c.env.DB.prepare('SELECT * FROM media WHERE id = ?').bind(res.meta?.last_row_id).first()
  return ok(c, row)
})

secured.delete('/media/:id', async (c) => {
  const id = asInt(c.req.param('id'))
  const row = await c.env.DB.prepare('SELECT * FROM media WHERE id = ?').bind(id).first<any>()
  if (!row) throw apiError(404, 'error.media_not_found')
  const url = String(row.url || '')
  if (url.startsWith('/uploads/')) {
    try {
      await c.env.BUCKET.delete(url.slice('/uploads/'.length))
    } catch {
      /* ignore */
    }
  }
  await c.env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id).run()
  await writeAudit(c.env, c, 'media.delete', String(id), url)
  return ok(c, { deleted: true })
})

// ---------- audit logs ----------

secured.get('/audit-logs', async (c) => {
  const { page, pageSize, offset } = parsePagination(c)
  const totalRow = await c.env.DB.prepare('SELECT COUNT(*) AS total FROM audit_logs').first<{ total: number }>()
  const total = Number(totalRow?.total || 0)
  const res = await c.env.DB.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ? OFFSET ?').bind(pageSize, offset).all()
  return okPage(c, (res.results || []) as any[], page, pageSize, total)
})

adminRoutes.route('/', secured)

void manualStockRemaining
void serializeCategory
void computeAllowedChannels
