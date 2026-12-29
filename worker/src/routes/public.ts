import { Hono } from 'hono'
import type { Env } from '../lib/core'
import { apiError, ok, okPage, parsePagination } from '../lib/core'
import {
  getPublicProductBySlug,
  listPublicProducts,
  serializeBanner,
  serializeCategory,
  serializePost,
} from '../lib/catalog'
import { buildPublicConfig } from '../lib/settings'

export const publicRoutes = new Hono<{ Bindings: Env }>()

// 前台动态接口不做边缘/浏览器缓存：后台改完商品、分类、公告或设置后，
// 前台刷新即可立即看到最新内容，不会被旧的缓存结果拖住。
function noStore(c: { header: (name: string, value: string) => void }) {
  c.header('Cache-Control', 'no-store')
}

// 公告按发布时间倒序（最新在最上面）；sort_order 仅作为同一时间的次序。
const POST_ORDER = "COALESCE(NULLIF(published_at, ''), created_at) DESC, sort_order DESC, id DESC"

publicRoutes.get('/config', async (c) => {
  noStore(c)
  return ok(c, await buildPublicConfig(c.env, c.req.url))
})

publicRoutes.get('/products', async (c) => {
  noStore(c)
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

publicRoutes.get('/products/:slug', async (c) => {
  noStore(c)
  const slug = c.req.param('slug')
  const product = await getPublicProductBySlug(c.env, slug)
  if (!product) throw apiError(404, 'error.product_not_found')
  return ok(c, product)
})

publicRoutes.get('/categories', async (c) => {
  noStore(c)
  const res = await c.env.DB.prepare(
    'SELECT * FROM categories WHERE is_active = 1 AND deleted_at IS NULL ORDER BY sort_order DESC, id ASC',
  ).all()
  return ok(c, ((res.results || []) as any[]).map(serializeCategory))
})

publicRoutes.get('/member-levels', async (c) => {
  noStore(c)
  return ok(c, [])
})

publicRoutes.get('/posts', async (c) => {
  noStore(c)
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
    `SELECT * FROM posts WHERE ${whereSql} ORDER BY ${POST_ORDER} LIMIT ? OFFSET ?`,
  )
    .bind(...binds, pageSize, offset)
    .all()
  const raw = ((res.results || []) as any[]).map((row) => {
    const item = serializePost(row)
    return item
  })
  return okPage(c, raw, page, pageSize, total)
})

publicRoutes.get('/posts/:slug', async (c) => {
  noStore(c)
  const slug = c.req.param('slug')
  const row = await c.env.DB.prepare("SELECT * FROM posts WHERE slug = ? AND type = 'notice' AND is_published = 1 AND deleted_at IS NULL")
    .bind(slug)
    .first<any>()
  if (!row) throw apiError(404, 'error.post_not_found')
  return ok(c, serializePost(row))
})

publicRoutes.get('/banners', async (c) => {
  noStore(c)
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

// 兼容旧前端可能调用的公告接口：复用 posts 中 type=notice 的数据
publicRoutes.get('/notices', async (c) => {
  noStore(c)
  const { page, pageSize, offset } = parsePagination(c)
  const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM posts WHERE is_published = 1 AND deleted_at IS NULL AND type = 'notice'`).first<{ total: number }>()
  const total = Number(totalRow?.total || 0)
  const res = await c.env.DB.prepare(
    `SELECT * FROM posts WHERE is_published = 1 AND deleted_at IS NULL AND type = 'notice' ORDER BY ${POST_ORDER} LIMIT ? OFFSET ?`,
  )
    .bind(pageSize, offset)
    .all()
  return okPage(c, ((res.results || []) as any[]).map(serializePost), page, pageSize, total)
})
