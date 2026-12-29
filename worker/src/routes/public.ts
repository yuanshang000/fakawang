import { Hono } from 'hono'
import type { Env } from '../lib/core'
import { apiError, ok, okPage, parsePagination, withEdgeCache } from '../lib/core'
import {
  getPublicProductBySlug,
  listPublicProducts,
  serializeBanner,
  serializeCategory,
  serializePost,
} from '../lib/catalog'
import { buildPublicConfig } from '../lib/settings'

export const publicRoutes = new Hono<{ Bindings: Env }>()

// 浏览器缓存要短（站长改完设置尽快生效），边缘缓存可以长一些，避免重复查 D1。
const CONFIG_CACHE = 'public, max-age=0, s-maxage=30'
const PUBLIC_CACHE = 'public, max-age=0, s-maxage=120'

publicRoutes.get('/config', async (c) => {
  return withEdgeCache(
    c,
    CONFIG_CACHE,
    async () => ok(c, await buildPublicConfig(c.env, c.req.url)),
    // server_time 用于校正倒计时，命中边缘缓存时按当前时间重写，不能返回缓存里的旧值。
    (payload) => (payload?.data ? { ...payload, data: { ...payload.data, server_time: Date.now() } } : payload),
  )
})

publicRoutes.get('/products', async (c) => {
  return withEdgeCache(c, PUBLIC_CACHE, async () => {
    const { page, pageSize, offset } = parsePagination(c)
    const { items, total } = await listPublicProducts(c.env, {
      categoryId: c.req.query('category_id'),
      search: c.req.query('search') || c.req.query('keyword') || '',
      page,
      pageSize,
      offset,
    })
    return okPage(c, items, page, pageSize, total)
  })
})

publicRoutes.get('/products/:slug', async (c) => {
  return withEdgeCache(c, PUBLIC_CACHE, async () => {
    const slug = c.req.param('slug')
    const product = await getPublicProductBySlug(c.env, slug)
    if (!product) throw apiError(404, 'error.product_not_found')
    return ok(c, product)
  })
})

publicRoutes.get('/categories', async (c) => {
  return withEdgeCache(c, PUBLIC_CACHE, async () => {
    const res = await c.env.DB.prepare(
      'SELECT * FROM categories WHERE is_active = 1 AND deleted_at IS NULL ORDER BY sort_order DESC, id ASC',
    ).all()
    return ok(c, ((res.results || []) as any[]).map(serializeCategory))
  })
})

publicRoutes.get('/member-levels', async (c) => {
  return withEdgeCache(c, PUBLIC_CACHE, async () => ok(c, []))
})

publicRoutes.get('/posts', async (c) => {
  return withEdgeCache(c, PUBLIC_CACHE, async () => {
    const { page, pageSize, offset } = parsePagination(c)
    const where: string[] = ['is_published = 1', 'deleted_at IS NULL']
    const binds: any[] = []
    const type = (c.req.query('type') || 'notice').trim()
    if (type) {
      where.push('type = ?')
      binds.push(type)
    }
    const categoryId = Number(c.req.query('category_id') || 0)
    if (categoryId > 0) {
      where.push('category_id = ?')
      binds.push(categoryId)
    }
    const search = (c.req.query('search') || '').trim()
    if (search) {
      const kw = `%${search}%`
      where.push('(slug LIKE ? OR title_json LIKE ? OR summary_json LIKE ?)')
      binds.push(kw, kw, kw)
    }
    const whereSql = where.join(' AND ')
    const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM posts WHERE ${whereSql}`).bind(...binds).first<{ total: number }>()
    const total = Number(totalRow?.total || 0)
    const res = await c.env.DB.prepare(
      `SELECT * FROM posts WHERE ${whereSql} ORDER BY sort_order DESC, COALESCE(published_at, created_at) DESC, id DESC LIMIT ? OFFSET ?`,
    )
      .bind(...binds, pageSize, offset)
      .all()
    const raw = ((res.results || []) as any[]).map((row) => {
      const item = serializePost(row)
      return item
    })
    return okPage(c, raw, page, pageSize, total)
  })
})

publicRoutes.get('/posts/:slug', async (c) => {
  return withEdgeCache(c, PUBLIC_CACHE, async () => {
    const slug = c.req.param('slug')
    const row = await c.env.DB.prepare("SELECT * FROM posts WHERE slug = ? AND type = 'notice' AND is_published = 1 AND deleted_at IS NULL")
      .bind(slug)
      .first<any>()
    if (!row) throw apiError(404, 'error.post_not_found')
    return ok(c, serializePost(row))
  })
})

publicRoutes.get('/banners', async (c) => {
  return withEdgeCache(c, PUBLIC_CACHE, async () => {
    const position = (c.req.query('position') || '').trim()
    const limitRaw = Number(c.req.query('limit') || 20)
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 100) : 20
    const now = new Date().toISOString()
    const where: string[] = ['is_active = 1', 'deleted_at IS NULL', '(start_at IS NULL OR start_at = \'\' OR start_at <= ?)', '(end_at IS NULL OR end_at = \'\' OR end_at >= ?)']
    const binds: any[] = [now, now]
    if (position) {
      where.push('position = ?')
      binds.push(position)
    }
    const res = await c.env.DB.prepare(
      `SELECT * FROM banners WHERE ${where.join(' AND ')} ORDER BY sort_order DESC, id ASC LIMIT ?`,
    )
      .bind(...binds, limit)
      .all()
    return ok(c, ((res.results || []) as any[]).map(serializeBanner))
  })
})

// 兼容旧前端可能调用的公告接口：复用 posts 中 type=notice 的数据
publicRoutes.get('/notices', async (c) => {
  return withEdgeCache(c, PUBLIC_CACHE, async () => {
    const { page, pageSize, offset } = parsePagination(c)
    const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM posts WHERE is_published = 1 AND deleted_at IS NULL AND type = 'notice'`).first<{ total: number }>()
    const total = Number(totalRow?.total || 0)
    const res = await c.env.DB.prepare(
      `SELECT * FROM posts WHERE is_published = 1 AND deleted_at IS NULL AND type = 'notice' ORDER BY sort_order DESC, COALESCE(published_at, created_at) DESC, id DESC LIMIT ? OFFSET ?`,
    )
      .bind(pageSize, offset)
      .all()
    return okPage(c, ((res.results || []) as any[]).map(serializePost), page, pageSize, total)
  })
})
