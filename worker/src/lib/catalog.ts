import type { Env } from './core'
import { fmtMoney, jsonParse } from './core'

export type StockDisplayMode = 'exact' | 'status' | 'range' | 'hidden'

const LOW_STOCK_THRESHOLD = 5

export function normalizeStockDisplayMode(mode: unknown): StockDisplayMode {
  const v = String(mode || '').trim()
  if (v === 'status' || v === 'range' || v === 'hidden') return v
  return 'exact'
}

export function stockStatus(q: number): string {
  if (q < 0) return 'unlimited'
  if (q === 0) return 'out_of_stock'
  if (q <= LOW_STOCK_THRESHOLD) return 'low_stock'
  return 'in_stock'
}

export function stockRange(q: number): { min: number; max?: number } {
  if (q <= 5) return { min: 1, max: 5 }
  if (q <= 20) return { min: 6, max: 20 }
  if (q <= 50) return { min: 21, max: 50 }
  if (q <= 100) return { min: 51, max: 100 }
  return { min: 100 }
}

export function stockDisplayInfo(modeRaw: unknown, q: number) {
  const mode = normalizeStockDisplayMode(modeRaw)
  const status = stockStatus(q)
  const quantityHidden = mode !== 'exact'
  let display: string
  let rangeMin: number | undefined
  let rangeMax: number | undefined
  if (mode === 'exact') {
    display = 'exact'
  } else if (mode === 'status') {
    display = status
  } else if (mode === 'hidden') {
    display = status === 'in_stock' || status === 'low_stock' ? 'hidden' : status
  } else {
    if (status === 'in_stock' || status === 'low_stock') {
      const range = stockRange(q)
      rangeMin = range.min
      rangeMax = range.max
      display = rangeMax === undefined ? 'range_100_plus' : `range_${range.min}_${range.max}`
    } else {
      display = status
    }
  }
  return { mode, status, quantityHidden, display, rangeMin, rangeMax }
}

/** 非 exact 模式下对数量做掩码：-1 保留（无限），<=0 → 0，>0 → 1 */
export function maskStock(q: number, mode: StockDisplayMode): number {
  if (mode === 'exact') return q
  if (q < 0) return -1
  if (q <= 0) return 0
  return 1
}

export function manualStockRemaining(total: number, locked: number, sold: number): number {
  if (Number(total) === -1) return -1
  return Math.max(0, Number(total || 0) - Number(locked || 0) - Number(sold || 0))
}

export function serializeCategory(row: any): Record<string, any> {
  const out: Record<string, any> = {
    id: row.id,
    parent_id: row.parent_id || 0,
    slug: row.slug,
    name: jsonParse(row.name_json, {}),
    sort_order: row.sort_order || 0,
  }
  if (row.icon) out.icon = row.icon
  return out
}

export function serializePost(row: any): Record<string, any> {
  const out: Record<string, any> = {
    id: row.id,
    slug: row.slug,
    type: row.type,
    title: jsonParse(row.title_json, {}),
    summary: jsonParse(row.summary_json, {}),
    content: jsonParse(row.content_json, {}),
    published_at: row.published_at || null,
  }
  if (row.thumbnail) out.thumbnail = row.thumbnail
  return out
}

export function serializeBanner(row: any): Record<string, any> {
  const out: Record<string, any> = {
    id: row.id,
    position: row.position,
    title: jsonParse(row.title_json, {}),
    subtitle: jsonParse(row.subtitle_json, {}),
    image: row.image || '',
    link_type: row.link_type || 'none',
    open_in_new_tab: Boolean(row.open_in_new_tab),
  }
  if (row.mobile_image) out.mobile_image = row.mobile_image
  if (row.link_type && row.link_type !== 'none' && row.link_value) out.link_value = row.link_value
  return out
}

export interface ProductBundle {
  product: any
  category: any | null
  skus: any[]
  autoCounts: Record<number, number>
}

export function serializeSku(
  sku: any,
  fulfillmentType: string,
  autoAvailable: number,
  displayModeRaw: unknown,
): Record<string, any> {
  const mode = normalizeStockDisplayMode(displayModeRaw)
  const skuMode = normalizeStockDisplayMode(sku.stock_display_mode) === 'exact' && displayModeRaw
    ? mode
    : mode
  const manualQty = manualStockRemaining(sku.manual_stock_total, sku.manual_stock_locked, sku.manual_stock_sold)
  const q = fulfillmentType === 'auto' ? autoAvailable : manualQty
  const info = stockDisplayInfo(skuMode, q)
  const out: Record<string, any> = {
    id: sku.id,
    sku_code: sku.sku_code,
    spec_values: jsonParse(sku.spec_values_json, {}),
    price_amount: fmtMoney(sku.price_amount),
    manual_stock_total: maskStock(manualQty, info.mode),
    manual_stock_sold: maskStock(Number(sku.manual_stock_sold || 0), info.mode),
    auto_stock_available: maskStock(autoAvailable, info.mode),
    upstream_stock: 0,
    stock_status: info.status,
    stock_display_mode: info.mode,
    stock_display: info.display,
    stock_quantity_hidden: info.quantityHidden,
    is_sold_out: info.status === 'out_of_stock',
    is_active: true,
  }
  if (info.rangeMin !== undefined) out.stock_range_min = info.rangeMin
  if (info.rangeMax !== undefined) out.stock_range_max = info.rangeMax
  return out
}

export function serializeProduct(bundle: ProductBundle): Record<string, any> {
  const { product, category, skus, autoCounts } = bundle
  const mode = normalizeStockDisplayMode(product.stock_display_mode)
  const fulfillmentType = product.fulfillment_type === 'auto' ? 'auto' : 'manual'

  const activeSkus = skus.filter((s) => s.product_id === product.id && Number(s.is_active) === 1 && !s.deleted_at)
  const totalAuto = activeSkus.reduce((sum, s) => sum + (autoCounts[s.id] || 0), 0)

  // product-level stock quantity
  let qty: number
  if (fulfillmentType === 'auto') {
    qty = totalAuto
  } else if (activeSkus.length === 0) {
    qty = manualStockRemaining(product.manual_stock_total ?? 0, product.manual_stock_locked ?? 0, product.manual_stock_sold ?? 0)
  } else if (activeSkus.some((s) => Number(s.manual_stock_total) === -1)) {
    qty = -1
  } else {
    qty = activeSkus.reduce((sum, s) => sum + manualStockRemaining(s.manual_stock_total, s.manual_stock_locked, s.manual_stock_sold), 0)
  }
  const info = stockDisplayInfo(mode, qty)

  const displayPriceCents = activeSkus.length > 0 ? Number(activeSkus[0].price_amount) : Number(product.price_amount || 0)

  const out: Record<string, any> = {
    id: product.id,
    category_id: product.category_id || 0,
    slug: product.slug,
    seo_meta: jsonParse(product.seo_meta_json, null),
    title: jsonParse(product.title_json, {}),
    description: jsonParse(product.description_json, {}),
    content: jsonParse(product.content_json, {}),
    price_amount: fmtMoney(displayPriceCents),
    images: jsonParse(product.images_json, []),
    tags: jsonParse(product.tags_json, []),
    purchase_type: product.purchase_type === 'member' ? 'member' : 'guest',
    min_purchase_quantity: Number(product.min_purchase_quantity || 0),
    max_purchase_quantity: Number(product.max_purchase_quantity || 0),
    stock_display_mode: info.mode,
    stock_display: info.display,
    stock_quantity_hidden: info.quantityHidden,
    fulfillment_type: fulfillmentType,
    manual_form_schema: jsonParse(product.manual_form_schema_json, { fields: [] }),
    manual_stock_available: maskStock(fulfillmentType === 'manual' ? qty : 0, info.mode),
    auto_stock_available: maskStock(fulfillmentType === 'auto' ? qty : 0, info.mode),
    stock_status: info.status,
    is_sold_out: info.status === 'out_of_stock',
    category: category
      ? {
          id: category.id,
          parent_id: category.parent_id || 0,
          slug: category.slug,
          name: jsonParse(category.name_json, {}),
          ...(category.icon ? { icon: category.icon } : {}),
          sort_order: category.sort_order || 0,
        }
      : { id: 0, parent_id: 0, slug: '', name: {}, sort_order: 0 },
  }
  if (info.rangeMin !== undefined) out.stock_range_min = info.rangeMin
  if (info.rangeMax !== undefined) out.stock_range_max = info.rangeMax

  const channelIds = jsonParse<number[]>(product.payment_channel_ids_json, [])
  if (Array.isArray(channelIds) && channelIds.length > 0) out.payment_channel_ids = channelIds

  if (activeSkus.length > 0) {
    out.skus = activeSkus.map((s) => serializeSku(s, fulfillmentType, autoCounts[s.id] || 0, mode))
  }
  return out
}

async function loadSkusAndCounts(
  db: D1Database,
  productIds: number[],
): Promise<{ skusByProduct: Record<number, any[]>; autoCounts: Record<number, number> }> {
  const skusByProduct: Record<number, any[]> = {}
  const autoCounts: Record<number, number> = {}
  if (productIds.length === 0) return { skusByProduct, autoCounts }

  const placeholders = productIds.map(() => '?').join(',')
  const skuRes = await db
    .prepare(
      `SELECT * FROM product_skus WHERE product_id IN (${placeholders}) AND is_active = 1 AND deleted_at IS NULL ORDER BY sort_order DESC, id ASC`,
    )
    .bind(...productIds)
    .all()
  const skus = skuRes.results || []
  const skuIds: number[] = []
  for (const s of skus as any[]) {
    if (!skusByProduct[s.product_id]) skusByProduct[s.product_id] = []
    skusByProduct[s.product_id].push(s)
    skuIds.push(s.id)
  }
  if (skuIds.length > 0) {
    const ph = skuIds.map(() => '?').join(',')
    const cntRes = await db
      .prepare(`SELECT sku_id, COUNT(*) AS cnt FROM card_secrets WHERE sku_id IN (${ph}) AND status = 'available' GROUP BY sku_id`)
      .bind(...skuIds)
      .all()
    for (const row of (cntRes.results || []) as any[]) {
      autoCounts[row.sku_id] = Number(row.cnt || 0)
    }
  }
  return { skusByProduct, autoCounts }
}

export interface PublicProductQuery {
  categoryId?: string
  search?: string
  page: number
  pageSize: number
  offset: number
}

export async function listPublicProducts(env: Env, q: PublicProductQuery): Promise<{ items: any[]; total: number }> {
  const db = env.DB
  const where: string[] = ['p.is_active = 1', 'p.deleted_at IS NULL', 'c.is_active = 1', 'c.deleted_at IS NULL']
  const binds: any[] = []

  if (q.categoryId !== undefined && String(q.categoryId).trim() !== '') {
    const raw = String(q.categoryId).trim()
    if (/^\d+$/.test(raw)) {
      const catId = Number(raw)
      const cat = await db.prepare('SELECT id, parent_id FROM categories WHERE id = ? AND deleted_at IS NULL').bind(catId).first<any>()
      if (cat && Number(cat.parent_id) === 0) {
        const children = await db
          .prepare('SELECT id FROM categories WHERE parent_id = ? AND is_active = 1 AND deleted_at IS NULL')
          .bind(catId)
          .all()
        const ids = [catId, ...((children.results || []) as any[]).map((r) => Number(r.id))]
        where.push(`p.category_id IN (${ids.map(() => '?').join(',')})`)
        binds.push(...ids)
      } else {
        where.push('p.category_id = ?')
        binds.push(catId)
      }
    } else {
      where.push('1 = 0')
    }
  }

  if (q.search && q.search.trim() !== '') {
    const kw = `%${q.search.trim()}%`
    where.push(
      '(p.slug LIKE ? OR p.title_json LIKE ? OR p.description_json LIKE ? OR EXISTS (SELECT 1 FROM product_skus s WHERE s.product_id = p.id AND s.sku_code LIKE ?))',
    )
    binds.push(kw, kw, kw, kw)
    if (/^\d+$/.test(q.search.trim())) {
      const lastIdx = where.length - 1
      where[lastIdx] = `(${where[lastIdx].slice(0, -1)} OR p.id = ?)`
      binds.push(Number(q.search.trim()))
    }
  }

  const whereSql = where.join(' AND ')
  const totalRow = await db
    .prepare(`SELECT COUNT(*) AS total FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE ${whereSql}`)
    .bind(...binds)
    .first<{ total: number }>()
  const total = Number(totalRow?.total || 0)

  const res = await db
    .prepare(
      `SELECT p.*, c.parent_id AS c_parent_id, c.slug AS c_slug, c.name_json AS c_name_json, c.icon AS c_icon, c.sort_order AS c_sort_order
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
       WHERE ${whereSql}
       ORDER BY p.sort_order DESC, p.created_at DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...binds, q.pageSize, q.offset)
    .all()

  const rows = (res.results || []) as any[]
  const { skusByProduct, autoCounts } = await loadSkusAndCounts(db, rows.map((r) => Number(r.id)))

  const items = rows.map((row) => {
    const category = row.category_id
      ? {
          id: row.category_id,
          parent_id: row.c_parent_id || 0,
          slug: row.c_slug || '',
          name_json: row.c_name_json || '{}',
          icon: row.c_icon || '',
          sort_order: row.c_sort_order || 0,
        }
      : null
    return serializeProduct({
      product: row,
      category,
      skus: skusByProduct[row.id] || [],
      autoCounts,
    })
  })
  return { items, total }
}

export async function getPublicProductBySlug(env: Env, slug: string): Promise<any | null> {
  const db = env.DB
  const row = await db
    .prepare(
      `SELECT p.*, c.parent_id AS c_parent_id, c.slug AS c_slug, c.name_json AS c_name_json, c.icon AS c_icon, c.sort_order AS c_sort_order
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.slug = ? AND p.is_active = 1 AND p.deleted_at IS NULL AND c.is_active = 1 AND c.deleted_at IS NULL`,
    )
    .bind(slug)
    .first<any>()
  if (!row) return null
  const { skusByProduct, autoCounts } = await loadSkusAndCounts(db, [Number(row.id)])
  const category = row.category_id
    ? {
        id: row.category_id,
        parent_id: row.c_parent_id || 0,
        slug: row.c_slug || '',
        name_json: row.c_name_json || '{}',
        icon: row.c_icon || '',
        sort_order: row.c_sort_order || 0,
      }
    : null
  return serializeProduct({
    product: row,
    category,
    skus: skusByProduct[row.id] || [],
    autoCounts,
  })
}

/** 后台商品对象（包含完整 SKU / 库存字段，不做前端掩码） */
export async function getAdminProduct(env: Env, id: number): Promise<any | null> {
  const db = env.DB
  const row = await db.prepare('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL').bind(id).first<any>()
  if (!row) return null
  const skuRes = await db
    .prepare('SELECT * FROM product_skus WHERE product_id = ? AND deleted_at IS NULL ORDER BY sort_order DESC, id ASC')
    .bind(id)
    .all()
  const skus = (skuRes.results || []) as any[]
  const skuIds = skus.map((s) => Number(s.id))
  let autoCounts: Record<number, number> = {}
  if (skuIds.length > 0) {
    const ph = skuIds.map(() => '?').join(',')
    const cnt = await db
      .prepare(`SELECT sku_id, COUNT(*) AS cnt FROM card_secrets WHERE sku_id IN (${ph}) AND status = 'available' GROUP BY sku_id`)
      .bind(...skuIds)
      .all()
    for (const r of (cnt.results || []) as any[]) autoCounts[r.sku_id] = Number(r.cnt || 0)
  }
  const cat = row.category_id
    ? await db.prepare('SELECT * FROM categories WHERE id = ?').bind(row.category_id).first<any>()
    : null
  return {
    id: row.id,
    category_id: row.category_id || 0,
    slug: row.slug,
    seo_meta: jsonParse(row.seo_meta_json, {}),
    title: jsonParse(row.title_json, {}),
    description: jsonParse(row.description_json, {}),
    content: jsonParse(row.content_json, {}),
    instructions: jsonParse(row.instructions_json, {}),
    price_amount: fmtMoney(row.price_amount),
    price_amount_cents: Number(row.price_amount || 0),
    images: jsonParse(row.images_json, []),
    tags: jsonParse(row.tags_json, []),
    purchase_type: row.purchase_type,
    min_purchase_quantity: Number(row.min_purchase_quantity || 0),
    max_purchase_quantity: Number(row.max_purchase_quantity || 0),
    stock_display_mode: normalizeStockDisplayMode(row.stock_display_mode),
    fulfillment_type: row.fulfillment_type,
    manual_form_schema: jsonParse(row.manual_form_schema_json, { fields: [] }),
    payment_channel_ids: jsonParse(row.payment_channel_ids_json, []),
    is_active: Boolean(row.is_active),
    sort_order: Number(row.sort_order || 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
    category: cat ? serializeCategory(cat) : null,
    manual_stock_total: Number(row.manual_stock_total ?? 0),
    skus: skus.map((s) => ({
      id: s.id,
      product_id: s.product_id,
      sku_code: s.sku_code,
      spec_values: jsonParse(s.spec_values_json, {}),
      price_amount: fmtMoney(s.price_amount),
      manual_stock_total: Number(s.manual_stock_total ?? 0),
      manual_stock_locked: Number(s.manual_stock_locked || 0),
      manual_stock_sold: Number(s.manual_stock_sold || 0),
      auto_stock_available: autoCounts[s.id] || 0,
      is_active: Boolean(s.is_active),
      sort_order: Number(s.sort_order || 0),
    })),
  }
}
