import { Hono } from 'hono'
import type { Context } from 'hono'
import type { Env } from './lib/core'
import { apiError, ApiError, nowIso, translate, withEdgeCache } from './lib/core'
import { publicRoutes } from './routes/public'
import { guestRoutes } from './routes/guest'
import { adminRoutes } from './routes/admin'
import { notifyRoutes } from './routes/notify'
import { expireOrder, releaseReservedStock, loadOrderItems, type OrderRow } from './lib/orders'
import { syncPendingPerpayPayments } from './lib/payments'

const app = new Hono<{ Bindings: Env }>()

app.onError((err, c) => {
  const locale = (() => {
    const raw = String(c.req.header('X-Lang') || c.req.query('lang') || 'zh-CN').toLowerCase()
    if (raw.startsWith('zh-tw') || raw.startsWith('zh-hk')) return 'zh-TW'
    if (raw.startsWith('en')) return 'en-US'
    return 'zh-CN'
  })()
  if (err instanceof ApiError) {
    return c.json({ status_code: err.statusCode, msg: translate(err.key, locale), data: null }, err.statusCode as any)
  }
  console.error('Unhandled error:', err)
  return c.json({ status_code: 500, msg: translate('error.internal', locale), data: null }, 500)
})

app.notFound((c) => {
  if (new URL(c.req.url).pathname.startsWith('/api/')) {
    return c.json({ status_code: 404, msg: translate('error.not_found'), data: null }, 404)
  }
  return c.text('Not Found', 404)
})

// ---------- API ----------
const api = new Hono<{ Bindings: Env }>()
api.route('/public', publicRoutes)
api.route('/guest', guestRoutes)
api.route('/payments', notifyRoutes)
api.route('/admin', adminRoutes)
api.all('*', (c) => c.json({ status_code: 404, msg: translate('error.not_found'), data: null }, 404))

app.route('/api/v1', api)
app.all('/api/*', (c) => c.json({ status_code: 404, msg: translate('error.not_found'), data: null }, 404))

app.get('/health', (c) => c.json({ status: 'ok', time: nowIso() }))

// ---------- R2 media ----------
const MEDIA_CACHE = 'public, max-age=31536000, s-maxage=31536000, immutable'

app.get('/uploads/*', async (c) => {
  const url = new URL(c.req.url)
  const key = decodeURIComponent(url.pathname.replace(/^\/uploads\//, ''))
  if (!key || key.includes('..')) return c.text('Not Found', 404)
  return withEdgeCache(c, MEDIA_CACHE, async () => {
    const obj = await c.env.BUCKET.get(key)
    if (!obj) return c.text('Not Found', 404)
    const headers = new Headers()
    obj.writeHttpMetadata(headers)
    headers.set('ETag', obj.httpEtag)
    headers.set('Cache-Control', MEDIA_CACHE)
    if (!headers.get('Content-Type')) headers.set('Content-Type', 'application/octet-stream')
    return new Response(obj.body, { status: 200, headers })
  })
})

// ---------- SEO ----------
function siteOrigin(c: Context<{ Bindings: Env }>): string {
  if (c.env.SITE_URL) return c.env.SITE_URL.replace(/\/+$/, '')
  try {
    return new URL(c.req.url).origin
  } catch {
    return ''
  }
}

app.get('/robots.txt', (c) => {
  const origin = siteOrigin(c)
  const body = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
})

app.get('/sitemap.xml', async (c) => {
  return withEdgeCache(c, 'public, max-age=600, s-maxage=3600', async () => {
    const origin = siteOrigin(c)
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const urls: Array<{ loc: string; lastmod?: string }> = [{ loc: `${origin}/` }]
    try {
      const products = await c.env.DB.prepare('SELECT slug, updated_at FROM products WHERE is_active = 1 AND deleted_at IS NULL ORDER BY id DESC LIMIT 2000').all()
      for (const p of (products.results || []) as any[]) urls.push({ loc: `${origin}/products/${encodeURIComponent(p.slug)}`, lastmod: p.updated_at })
      const posts = await c.env.DB.prepare("SELECT slug, updated_at FROM posts WHERE is_published = 1 AND deleted_at IS NULL AND type = 'notice' ORDER BY id DESC LIMIT 2000").all()
      for (const p of (posts.results || []) as any[]) {
        urls.push({ loc: `${origin}/notice/${encodeURIComponent(p.slug)}`, lastmod: p.updated_at })
      }
    } catch {
      /* 数据库未初始化时仍返回基础 sitemap */
    }
    const body =
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${esc(String(u.lastmod))}</lastmod>` : ''}</url>`).join('\n') +
      `\n</urlset>\n`
    return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } })
  })
})

// ---------- SPA fallback ----------
async function serveSpa(c: Context<{ Bindings: Env }>): Promise<Response> {
  const url = new URL(c.req.url)
  const path = url.pathname
  if (path === '/api' || path.startsWith('/api/') || path.startsWith('/uploads/')) {
    return c.text('Not Found', 404)
  }
  const assetRes = await c.env.ASSETS.fetch(c.req.raw)
  if (assetRes.status !== 404) return assetRes

  const isAdmin = path === '/admin' || path.startsWith('/admin/')
  const fallbackPath = isAdmin ? '/admin/index.html' : '/index.html'
  const fallbackReq = new Request(new URL(fallbackPath, url).toString(), { method: 'GET', headers: c.req.raw.headers })
  const fallbackRes = await c.env.ASSETS.fetch(fallbackReq)
  if (fallbackRes.status === 404) {
    return c.text('Frontend not built. Run `pnpm run build` in frontend/user and copy dist to worker/public.', 404)
  }
  return new Response(fallbackRes.body, {
    status: isAdmin ? 200 : 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}

app.get('*', serveSpa)

// ---------- scheduled maintenance ----------
export async function runMaintenance(env: Env): Promise<void> {
  const now = nowIso()
  const db = env.DB

  // 0) 定时主动查单：同步仍待支付的 PerPay 订单（本地部署没有公网回调，靠轮询确认）。
  //    放在过期处理之前，避免刚好在到期时付款的订单被先置为过期。
  await syncPendingPerpayPayments(env).catch((err) => console.error('syncPendingPerpayPayments failed', err))

  // 1) 待支付订单过期：释放库存/卡密
  const expired = await db
    .prepare(`SELECT * FROM orders WHERE status = 'pending_payment' AND expires_at IS NOT NULL AND expires_at <= ? ORDER BY id ASC LIMIT 200`)
    .bind(now)
    .all()
  for (const row of (expired.results || []) as unknown as OrderRow[]) {
    try {
      await expireOrder(env, row, 'expired')
    } catch (err) {
      console.error('expireOrder failed', row.order_no, err)
    }
  }

  // 2) 清理异常中断的中间态订单（停留在 creating 超过 10 分钟）
  const staleCutoff = new Date(Date.now() - 10 * 60_000).toISOString()
  const staleRes = await db
    .prepare(`UPDATE orders SET status = 'failed', updated_at = ? WHERE status = 'creating' AND created_at <= ? RETURNING *`)
    .bind(now, staleCutoff)
    .all()
  for (const row of (staleRes.results || []) as unknown as OrderRow[]) {
    try {
      await releaseReservedStock(env, row)
    } catch (err) {
      console.error('release stale order failed', row.order_no, err)
    }
  }
  // 新建订单事务成功但状态未能切换（极少见）的兜底：creating 且有 items 的，如果超过 10 分钟仍未完成则同样置 failed
  const staleItems = await db
    .prepare(`SELECT DISTINCT o.* FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.status = 'creating' AND o.created_at <= ? LIMIT 100`)
    .bind(staleCutoff)
    .all()
  for (const row of (staleItems.results || []) as unknown as OrderRow[]) {
    const changed = await db
      .prepare(`UPDATE orders SET status = 'failed', updated_at = ? WHERE id = ? AND status = 'creating'`)
      .bind(now, row.id)
      .run()
    if (Number(changed.meta?.changes ?? 0) === 1) await releaseReservedStock(env, row).catch(() => {})
  }

  // 3) 关闭已过期/已失效订单上仍为 pending 的支付记录
  await db
    .prepare(
      `UPDATE payments SET status = 'expired', updated_at = ? WHERE status = 'pending' AND expires_at IS NOT NULL AND expires_at <= ?`,
    )
    .bind(now, now)
    .run()

  // 4) 清理过期会话与限流窗口
  await db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').bind(Date.now()).run()
  await db.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(Math.floor(Date.now() / 1000) - 3600).run()
}

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runMaintenance(env))
  },
}

void loadOrderItems
void apiError
