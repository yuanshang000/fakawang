import type { Context } from 'hono'

export interface Env {
  DB: D1Database
  BUCKET: R2Bucket
  ASSETS: Fetcher
  ADMIN_USERNAME?: string
  ADMIN_PASSWORD?: string
  SESSION_SECRET?: string
  SITE_URL?: string
  ORDER_EXPIRE_MINUTES?: string
  TURNSTILE_SITE_KEY?: string
  TURNSTILE_SECRET_KEY?: string
}

export type Locale = 'zh-CN' | 'zh-TW' | 'en-US'

const MESSAGES: Record<string, Record<Locale, string>> = {
  'error.invalid_params': { 'zh-CN': '请求参数错误', 'zh-TW': '請求參數錯誤', 'en-US': 'Invalid request parameters' },
  'error.unauthorized': { 'zh-CN': '请先登录', 'zh-TW': '請先登入', 'en-US': 'Please sign in first' },
  'error.forbidden': { 'zh-CN': '没有权限', 'zh-TW': '沒有權限', 'en-US': 'Permission denied' },
  'error.not_found': { 'zh-CN': '资源不存在', 'zh-TW': '資源不存在', 'en-US': 'Not found' },
  'error.internal': { 'zh-CN': '服务异常，请稍后重试', 'zh-TW': '服務異常，請稍後重試', 'en-US': 'Internal error, please retry later' },
  'error.too_many_requests': { 'zh-CN': '操作过于频繁，请稍后再试', 'zh-TW': '操作過於頻繁，請稍後再試', 'en-US': 'Too many requests, please retry later' },
  'error.guest_email_required': { 'zh-CN': '请输入取单邮箱', 'zh-TW': '請輸入取單信箱', 'en-US': 'Email is required' },
  'error.guest_password_required': { 'zh-CN': '请输入取单密码', 'zh-TW': '請輸入取單密碼', 'en-US': 'Order password is required' },
  'error.guest_email_invalid': { 'zh-CN': '邮箱格式不正确', 'zh-TW': '信箱格式不正確', 'en-US': 'Invalid email address' },
  'error.guest_password_too_short': { 'zh-CN': '取单密码至少 6 位', 'zh-TW': '取單密碼至少 6 位', 'en-US': 'Order password must be at least 6 characters' },
  'error.guest_order_not_found': { 'zh-CN': '订单不存在或取单信息不正确', 'zh-TW': '訂單不存在或取單資訊不正確', 'en-US': 'Order not found or credentials do not match' },
  'error.order_empty': { 'zh-CN': '订单不能为空', 'zh-TW': '訂單不能為空', 'en-US': 'Order is empty' },
  'error.order_item_invalid': { 'zh-CN': '商品不存在或已下架', 'zh-TW': '商品不存在或已下架', 'en-US': 'Product not found or unavailable' },
  'error.order_quantity_invalid': { 'zh-CN': '购买数量不合法', 'zh-TW': '購買數量不合法', 'en-US': 'Invalid quantity' },
  'error.order_min_quantity': { 'zh-CN': '低于最小购买数量', 'zh-TW': '低於最小購買數量', 'en-US': 'Below minimum purchase quantity' },
  'error.order_max_quantity': { 'zh-CN': '超过最大购买数量', 'zh-TW': '超過最大購買數量', 'en-US': 'Exceeds maximum purchase quantity' },
  'error.order_stock_insufficient': { 'zh-CN': '库存不足', 'zh-TW': '庫存不足', 'en-US': 'Insufficient stock' },
  'error.order_not_found': { 'zh-CN': '订单不存在', 'zh-TW': '訂單不存在', 'en-US': 'Order not found' },
  'error.order_not_payable': { 'zh-CN': '订单当前状态不可支付', 'zh-TW': '訂單目前狀態不可支付', 'en-US': 'Order cannot be paid in its current state' },
  'error.order_expired': { 'zh-CN': '订单已过期', 'zh-TW': '訂單已過期', 'en-US': 'Order has expired' },
  'error.payment_channel_not_found': { 'zh-CN': '支付渠道不存在或已停用', 'zh-TW': '支付管道不存在或已停用', 'en-US': 'Payment channel not found or disabled' },
  'error.payment_amount_out_of_range': { 'zh-CN': '支付金额不在该渠道的限额范围内', 'zh-TW': '支付金額不在該管道的限額範圍內', 'en-US': 'Amount is outside the channel limits' },
  'error.payment_create_failed': { 'zh-CN': '创建支付失败', 'zh-TW': '建立支付失敗', 'en-US': 'Failed to create payment' },
  'error.payment_not_found': { 'zh-CN': '支付记录不存在', 'zh-TW': '支付記錄不存在', 'en-US': 'Payment not found' },
  'error.payment_verify_failed': { 'zh-CN': '支付回调校验失败', 'zh-TW': '支付回呼校驗失敗', 'en-US': 'Payment callback verification failed' },
  'error.admin_invalid_credentials': { 'zh-CN': '用户名或密码错误', 'zh-TW': '使用者名稱或密碼錯誤', 'en-US': 'Invalid username or password' },
  'error.admin_disabled': { 'zh-CN': '管理员账号已停用', 'zh-TW': '管理員帳號已停用', 'en-US': 'Admin account disabled' },
  'error.slug_exists': { 'zh-CN': '别名（slug）已存在', 'zh-TW': '別名（slug）已存在', 'en-US': 'Slug already exists' },
  'error.category_not_found': { 'zh-CN': '分类不存在', 'zh-TW': '分類不存在', 'en-US': 'Category not found' },
  'error.product_not_found': { 'zh-CN': '商品不存在', 'zh-TW': '商品不存在', 'en-US': 'Product not found' },
  'error.post_not_found': { 'zh-CN': '文章不存在', 'zh-TW': '文章不存在', 'en-US': 'Post not found' },
  'error.banner_not_found': { 'zh-CN': '横幅不存在', 'zh-TW': '橫幅不存在', 'en-US': 'Banner not found' },
  'error.channel_not_found': { 'zh-CN': '支付渠道不存在', 'zh-TW': '支付管道不存在', 'en-US': 'Payment channel not found' },
  'error.media_not_found': { 'zh-CN': '媒体文件不存在', 'zh-TW': '媒體檔案不存在', 'en-US': 'Media not found' },
  'error.upload_too_large': { 'zh-CN': '文件过大', 'zh-TW': '檔案過大', 'en-US': 'File too large' },
  'error.upload_invalid_type': { 'zh-CN': '不支持的文件类型', 'zh-TW': '不支援的檔案類型', 'en-US': 'Unsupported file type' },
  'error.fulfillment_not_delivered': { 'zh-CN': '订单尚未交付', 'zh-TW': '訂單尚未交付', 'en-US': 'Order is not delivered yet' },
  'error.admin_password_invalid': { 'zh-CN': '密码不符合要求（至少 8 位）', 'zh-TW': '密碼不符合要求（至少 8 位）', 'en-US': 'Password must be at least 8 characters' },
  'error.settings_invalid': { 'zh-CN': '设置内容不合法', 'zh-TW': '設定內容不合法', 'en-US': 'Invalid settings payload' },
  'error.category_has_products': { 'zh-CN': '该分类下还有商品，无法删除', 'zh-TW': '該分類下還有商品，無法刪除', 'en-US': 'Category still has products and cannot be deleted' },
  'error.sku_not_found': { 'zh-CN': '商品规格（SKU）不存在', 'zh-TW': '商品規格（SKU）不存在', 'en-US': 'SKU not found' },
  'error.secrets_empty': { 'zh-CN': '请填写要导入的卡密内容', 'zh-TW': '請填寫要匯入的卡密內容', 'en-US': 'No card secrets to import' },
  'error.order_not_deliverable': { 'zh-CN': '订单当前状态不可交付', 'zh-TW': '訂單目前狀態不可交付', 'en-US': 'Order cannot be delivered in its current state' },
  'error.product_has_orders': { 'zh-CN': '商品已产生订单，不能删除，可改为下架', 'zh-TW': '商品已產生訂單，不能刪除，可改為下架', 'en-US': 'Product has orders; deactivate it instead of deleting' },
  'error.slug_required': { 'zh-CN': '请填写别名（slug）', 'zh-TW': '請填寫別名（slug）', 'en-US': 'Slug is required' },
  'error.name_required': { 'zh-CN': '请填写名称', 'zh-TW': '請填寫名稱', 'en-US': 'Name is required' },
  'error.captcha_failed': { 'zh-CN': '人机验证未通过，请刷新后重试', 'zh-TW': '人機驗證未通過，請重新整理後重試', 'en-US': 'Human verification failed, please refresh and try again' },
}

export function normalizeLocale(raw?: string | null): Locale {
  const v = String(raw || '').trim().toLowerCase()
  if (v.startsWith('zh-tw') || v.startsWith('zh-hk') || v.startsWith('zh-hant')) return 'zh-TW'
  if (v.startsWith('en')) return 'en-US'
  return 'zh-CN'
}

export function localeOf(c: Context): Locale {
  return normalizeLocale(c.req.header('X-Lang') || c.req.query('lang') || 'zh-CN')
}

export function translate(key: string, locale: Locale = 'zh-CN'): string {
  const entry = MESSAGES[key]
  if (!entry) return key
  return entry[locale] || entry['zh-CN'] || key
}

export class ApiError extends Error {
  constructor(public statusCode: number, public key: string) {
    super(key)
  }
}

export function apiError(statusCode: number, key: string): ApiError {
  return new ApiError(statusCode, key)
}

export interface Pagination {
  page: number
  page_size: number
  total: number
  total_page: number
}

export function ok<T>(c: Context, data: T, status = 200) {
  return c.json({ status_code: 0, msg: 'success', data }, status as 200)
}

export function okPage<T>(c: Context, data: T[], page: number, pageSize: number, total: number) {
  const pagination: Pagination = {
    page,
    page_size: pageSize,
    total,
    total_page: total > 0 ? Math.ceil(total / pageSize) : 0,
  }
  return c.json({ status_code: 0, msg: 'success', data, pagination })
}

/**
 * 边缘缓存包装：命中缓存时不再查 D1 / 读 R2（仍会经过 Worker，Worker 请求数照常计）。
 * 只缓存 GET 的 200 响应；命中且传入 rewrite 时用最新值改写 JSON 再返回。
 * 本地单测 / 无 Cache API 环境下自动退化为直连。
 *
 * 缓存键带上 public_cache_version：后台每次写入都会更新版本号，旧缓存条目立刻不可达，
 * 避免改完横幅 / 商品 / 设置后前台长时间看到旧数据。
 */
export async function withEdgeCache(
  c: Context,
  cacheControl: string,
  build: () => Promise<Response>,
  rewrite?: (payload: any) => any,
): Promise<Response> {
  if (c.req.method !== 'GET') return build()
  let cache: Cache | null = null
  let key: Request | null = null
  try {
    cache = (caches as any)?.default || null
    if (cache) {
      const version = await readPublicCacheVersion(c)
      const u = new URL(c.req.url)
      u.searchParams.set('__pcv', version)
      key = new Request(u.toString(), { method: 'GET' })
    }
  } catch {
    cache = null
    key = null
  }
  if (cache && key) {
    try {
      const hit = await cache.match(key)
      if (hit) {
        if (!rewrite) return hit
        const payload = await hit.json()
        const headers = new Headers(hit.headers)
        headers.delete('Content-Length')
        return new Response(JSON.stringify(rewrite(payload)), { status: hit.status, headers })
      }
    } catch {
      /* 缓存读取失败时继续走真实数据 */
    }
  }
  const res = await build()
  if (res.status !== 200) return res
  const headers = new Headers(res.headers)
  headers.set('Cache-Control', cacheControl)
  const out = new Response(res.body, { status: res.status, headers })
  if (cache && key) {
    try {
      await cache.put(key, out.clone())
    } catch {
      /* 写入失败不影响返回 */
    }
  }
  return out
}

export const PUBLIC_CACHE_VERSION_KEY = 'public_cache_version'

async function readPublicCacheVersion(c: Context): Promise<string> {
  try {
    const row = await (c.env as Env).DB.prepare('SELECT value FROM settings WHERE key = ?')
      .bind(PUBLIC_CACHE_VERSION_KEY)
      .first<{ value: string }>()
    return String(row?.value || '0')
  } catch {
    return '0'
  }
}

/** 后台写入后让公共接口的边缘缓存立即失效（缓存键带版本号，旧条目自然过期）。 */
export async function bumpPublicCacheVersion(env: Env): Promise<void> {
  try {
    const token = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    await env.DB.prepare(
      'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    )
      .bind(PUBLIC_CACHE_VERSION_KEY, JSON.stringify(token), nowIso())
      .run()
  } catch {
    /* 清缓存失败不影响主流程 */
  }
}

export function parsePagination(c: Context): { page: number; pageSize: number; offset: number } {
  const rawPage = Number.parseInt(c.req.query('page') || '1', 10)
  let rawSize = Number.parseInt(c.req.query('page_size') || '20', 10)
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1
  if (!Number.isFinite(rawSize) || rawSize <= 0) rawSize = 20
  if (rawSize > 200) rawSize = 200
  return { page, pageSize: rawSize, offset: (page - 1) * rawSize }
}

// ---------- money (integer cents <-> 2-decimal string) ----------

export function fmtMoney(cents: number | null | undefined): string {
  const v = Number(cents || 0)
  return (v / 100).toFixed(2)
}

export function toCents(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    return Math.round(value * 100)
  }
  const text = String(value).trim()
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null
  const num = Number(text)
  if (!Number.isFinite(num)) return null
  return Math.round(num * 100)
}

// ---------- time ----------

export function nowIso(): string {
  return new Date().toISOString()
}

export function addMinutesIso(minutes: number, from = Date.now()): string {
  return new Date(from + minutes * 60_000).toISOString()
}

export function isExpired(iso: string | null | undefined): boolean {
  if (!iso) return false
  const ts = new Date(iso).getTime()
  return Number.isFinite(ts) && ts <= Date.now()
}

// ---------- ids ----------

let idCounter = -1

/** 52-bit 递增 ID：Date.now()*4096 + 计数器（当进程内唯一，跨请求不依赖数据库自增回填）。 */
export function genId(): number {
  if (idCounter < 0) idCounter = crypto.getRandomValues(new Uint32Array(1))[0] & 0xfff
  idCounter = (idCounter + 1) & 0xfff
  return Date.now() * 4096 + idCounter
}

function randomDigits(len: number): string {
  const buf = crypto.getRandomValues(new Uint32Array(len))
  let out = ''
  for (let i = 0; i < len; i += 1) out += String(buf[i] % 10)
  return out
}

export function randomHex(bytes = 16): string {
  const buf = crypto.getRandomValues(new Uint8Array(bytes))
  let out = ''
  for (const b of buf) out += b.toString(16).padStart(2, '0')
  return out
}

export function genOrderNo(): string {
  const d = new Date()
  const pad = (n: number, w = 2) => String(n).padStart(w, '0')
  const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`
  return `DJ${stamp}${randomDigits(6)}`
}

export function genPaymentNo(): string {
  const d = new Date()
  const pad = (n: number, w = 2) => String(n).padStart(w, '0')
  const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`
  return `PAY${stamp}${randomDigits(6)}`
}

export function genBatchNo(): string {
  const d = new Date()
  const pad = (n: number, w = 2) => String(n).padStart(w, '0')
  return `B${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}${randomDigits(4)}`
}

// ---------- json / encoding ----------

export function jsonParse<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback
  try {
    const parsed = JSON.parse(text)
    return (parsed ?? fallback) as T
  } catch {
    return fallback
  }
}

export function jsonStringify(value: unknown): string {
  try {
    return JSON.stringify(value ?? null)
  } catch {
    return 'null'
  }
}

export function b64urlDecode(input: string): Uint8Array {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/')
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i)
  return out
}

export function b64urlEncodeBytes(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function base64EncodeBytes(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

export function base64DecodeToBytes(input: string): Uint8Array {
  const bin = atob(input)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i)
  return out
}

export function clientIp(c: Context): string {
  return (
    c.req.header('CF-Connecting-IP') ||
    c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ||
    ''
  )
}

export function isEmailValid(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function slugify(input: string): string {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function normalizeSlug(input: unknown, fallback = ''): string {
  const raw = String(input ?? '').trim()
  return raw || fallback
}
