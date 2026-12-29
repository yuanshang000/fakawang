import type { Env } from './core'
import { jsonParse, jsonStringify, nowIso } from './core'

export type LocalizedText = Record<string, string>

export const SITE_CONFIG_KEY = 'site_config'
export const DEFAULT_PAYMENT_CHANNEL_KEY = 'default_payment_channel_id'
export const CAPTCHA_CONFIG_KEY = 'captcha'

export const CAPTCHA_SCENES = ['login', 'register_send_code', 'reset_send_code', 'guest_create_order', 'guest_order_lookup', 'gift_card_redeem'] as const

export function defaultCaptchaConfig(): Record<string, any> {
  return {
    // 默认启用 Turnstile；未配置 Site Key / Secret Key 时（见 isTurnstileConfigured）前端隐藏、后端跳过校验，避免未配置密钥时锁死登录/下单。
    provider: 'turnstile',
    scenes: {
      login: true,
      register_send_code: false,
      reset_send_code: false,
      guest_create_order: true,
      guest_order_lookup: true,
      gift_card_redeem: false,
    },
    turnstile: {
      site_key: '',
      secret_key: '',
      // 留空使用 Cloudflare 官方地址；中国大陆网络访问不稳定时，可填自建的反向代理地址（仍是同一份 api.js / siteverify）。
      script_url: '',
      verify_url: '',
    },
  }
}

/** 读取验证码配置（含密钥），仅用于服务端校验与后台设置页，不得直接返回给前台。 */
export async function getCaptchaConfig(env: Env): Promise<Record<string, any>> {
  const defaults = defaultCaptchaConfig()
  const stored = (await getSetting<Record<string, any>>(env, CAPTCHA_CONFIG_KEY)) || {}
  const providerRaw = String(stored.provider || 'none').toLowerCase()
  const provider = providerRaw === 'turnstile' ? 'turnstile' : 'none'
  return {
    provider,
    scenes: { ...defaults.scenes, ...(stored.scenes && typeof stored.scenes === 'object' ? stored.scenes : {}) },
    turnstile: { ...defaults.turnstile, ...(stored.turnstile && typeof stored.turnstile === 'object' ? stored.turnstile : {}) },
    env_configured: {
      site_key: Boolean(String(env.TURNSTILE_SITE_KEY || '').trim()),
      secret_key: Boolean(String(env.TURNSTILE_SECRET_KEY || '').trim()),
    },
  }
}

/** 是否已具备可用的 Turnstile 配置：provider 为 turnstile，且站内或环境变量提供了 Site Key 与 Secret Key。 */
export function isTurnstileConfigured(captcha: Record<string, any> | null | undefined, env?: Env | null): boolean {
  if (!captcha || String(captcha.provider || 'none').toLowerCase() !== 'turnstile') return false
  const siteKey = String(captcha?.turnstile?.site_key || env?.TURNSTILE_SITE_KEY || '').trim()
  const secretKey = String(captcha?.turnstile?.secret_key || env?.TURNSTILE_SECRET_KEY || '').trim()
  return Boolean(siteKey && secretKey)
}

/** 前台可见的验证码配置：不含 secret_key / verify_url。 */
export function publicCaptchaConfig(captcha: Record<string, any>, env?: Env | null): Record<string, any> {
  const turnstile = captcha.turnstile || {}
  return {
    provider: isTurnstileConfigured(captcha, env) ? 'turnstile' : 'none',
    scenes: captcha.scenes || {},
    turnstile: {
      site_key: String(turnstile.site_key || env?.TURNSTILE_SITE_KEY || '').trim(),
      script_url: String(turnstile.script_url || ''),
    },
  }
}

const L = (zh: string, tw: string, en: string): LocalizedText => ({ 'zh-CN': zh, 'zh-TW': tw, 'en-US': en })

export function defaultSiteConfig(): Record<string, any> {
  return {
    languages: ['zh-CN', 'zh-TW', 'en-US'],
    currency: 'CNY',
    storefront_template: 'classic',
    default_theme: 'light',
    template_mode: 'card',
    brand: {
      site_name: 'ysyx店铺',
      site_url: '',
      site_icon: '',
      site_logo: '',
      site_description: L('个人数字商品小店', '個人數位商品小店', 'A personal digital goods shop'),
    },
    contact: { telegram: '', whatsapp: '' },
    seo: {
      title: L('ysyx店铺', 'ysyx店铺', 'ysyx店铺'),
      keywords: L('数字商品,自动发货', '數位商品,自動發貨', 'digital goods, instant delivery'),
      description: L('个人数字商品小店', '個人數位商品小店', 'A personal digital goods shop'),
    },
    legal: {
      terms: L('', '', ''),
      privacy: L('', '', ''),
    },
    scripts: [],
    footer_links: [],
    nav_config: {
      builtin: { notice: true },
      custom_items: [],
    },
  }
}

export async function getSetting<T = any>(env: Env, key: string): Promise<T | null> {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>()
  if (!row) return null
  return jsonParse<T | null>(row.value, null)
}

export async function setSetting(env: Env, key: string, value: unknown): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
  )
    .bind(key, jsonStringify(value), nowIso())
    .run()
}

export async function getSiteConfig(env: Env): Promise<Record<string, any>> {
  const defaults = defaultSiteConfig()
  const stored = (await getSetting<Record<string, any>>(env, SITE_CONFIG_KEY)) || {}
  const merged: Record<string, any> = { ...defaults, ...stored }
  for (const key of ['brand', 'contact', 'seo', 'legal', 'nav_config']) {
    if (stored[key] && typeof stored[key] === 'object' && !Array.isArray(stored[key])) {
      merged[key] = { ...defaults[key], ...stored[key] }
    }
  }
  if (merged.nav_config && stored.nav_config) {
    merged.nav_config = {
      ...defaults.nav_config,
      ...stored.nav_config,
      builtin: { notice: (stored.nav_config.builtin || {}).notice !== false },
    }
  }
  return merged
}

export async function saveSiteConfig(env: Env, patch: Record<string, any>): Promise<Record<string, any>> {
  const current = await getSiteConfig(env)
  const allowed = [
    'languages',
    'currency',
    'storefront_template',
    'default_theme',
    'template_mode',
    'brand',
    'contact',
    'seo',
    'legal',
    'scripts',
    'footer_links',
    'nav_config',
    'announcement',
  ]
  const next: Record<string, any> = { ...current }
  for (const key of allowed) {
    if (patch[key] !== undefined) {
      if (patch[key] && typeof patch[key] === 'object' && !Array.isArray(patch[key]) && current[key] && typeof current[key] === 'object' && !Array.isArray(current[key])) {
        next[key] = { ...current[key], ...patch[key] }
      } else {
        next[key] = patch[key]
      }
    }
  }
  await setSetting(env, SITE_CONFIG_KEY, next)
  return next
}

export interface PublicPaymentChannel {
  id: number
  name: string
  provider_type: string
  channel_type: string
  interaction_mode: string
  min_amount: string
  max_amount: string
  hide_amount_out_range: boolean
  icon?: string
  fee_policy?: string
  fee_rate?: string
  fixed_fee?: string
}

export async function listActiveChannels(env: Env): Promise<any[]> {
  const res = await env.DB.prepare('SELECT * FROM payment_channels WHERE is_active = 1 ORDER BY sort_order DESC, id ASC').all()
  return res.results || []
}

export function serializePublicChannel(row: any): PublicPaymentChannel {
  const item: PublicPaymentChannel = {
    id: row.id,
    name: row.name,
    provider_type: row.provider_type,
    channel_type: row.channel_type,
    interaction_mode: row.interaction_mode || 'redirect',
    min_amount: fmtCents(row.min_amount),
    max_amount: fmtCents(row.max_amount),
    hide_amount_out_range: Boolean(row.hide_amount_out_range),
  }
  if (row.icon) item.icon = row.icon
  const feeRate = String(row.fee_rate ?? '0')
  const fixedFeeCents = Number(row.fixed_fee || 0)
  if (Number(feeRate) > 0 || fixedFeeCents > 0) {
    item.fee_policy = 'customer_surcharge'
    item.fee_rate = feeRate
    item.fixed_fee = fmtCents(fixedFeeCents)
  }
  return item
}

function fmtCents(cents: number | null | undefined): string {
  return (Number(cents || 0) / 100).toFixed(2)
}

function announcementVersion(a: any): string {
  const text = `${a.type || ''}|${JSON.stringify(a.title || {})}|${JSON.stringify(a.content || {})}`
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

export async function buildPublicConfig(env: Env, requestUrl: string): Promise<Record<string, any>> {
  const config = await getSiteConfig(env)
  const channels = (await listActiveChannels(env)).map(serializePublicChannel)
  const defaultChannelId = Number((await getSetting<number>(env, DEFAULT_PAYMENT_CHANNEL_KEY)) || 0) || 0
  const captcha = publicCaptchaConfig(await getCaptchaConfig(env), env)
  let host = 'localhost'
  let siteUrl = String(config.brand?.site_url || '').trim().replace(/\/+$/, '')
  try {
    const u = new URL(requestUrl)
    host = u.host
    if (!siteUrl) siteUrl = u.origin
  } catch {
    /* ignore */
  }

  const result: Record<string, any> = {
    ...config,
    brand: { ...config.brand, site_url: siteUrl },
    payment_channels: channels,
    captcha,
    telegram_auth: { enabled: false, bot_username: '', mini_app_url: '', mode: '' },
    google_auth: { enabled: false, client_id: '' },
    affiliate: { enabled: false, commission_rate: 0, confirm_days: 0, min_withdraw_amount: 0, withdraw_channels: [] },
    smtp_enabled: false,
    registration_enabled: false,
    email_verification_enabled: false,
    invite_only_enabled: false,
    email_domain_allowlist_enabled: false,
    allowed_email_domains: [],
    default_payment_channel_id: defaultChannelId,
    tenant: { mode: 'main', host },
    server_time: Date.now(),
    app_version: 'v1.0.0',
  }

  const announcement = config.announcement
  if (announcement && announcement.enabled !== false) {
    const now = Date.now()
    const startOk = !announcement.start_at || new Date(announcement.start_at).getTime() <= now
    const endOk = !announcement.end_at || new Date(announcement.end_at).getTime() >= now
    const hasContent = Object.values(announcement.content || {}).some((v) => String(v || '').trim() !== '')
    if (startOk && endOk && hasContent) {
      result.announcement = {
        type: announcement.type || 'normal',
        title: announcement.title || {},
        content: announcement.content || {},
        version: announcementVersion(announcement),
      }
    } else {
      delete result.announcement
    }
  } else {
    delete result.announcement
  }

  return result
}
