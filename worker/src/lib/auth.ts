import type { Context, MiddlewareHandler } from 'hono'
import { type Env, apiError, b64urlDecode, clientIp, localeOf, translate } from './core'
import { hashGuestPassword, hashPassword, sha256Hex, verifyPassword } from './crypto'
import { getCaptchaConfig, isTurnstileConfigured } from './settings'

// ---------- rate limit (D1 fixed window) ----------

export async function allow(db: D1Database, key: string, limit: number, windowSec: number): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000)
  const windowStart = now - (now % windowSec)
  const [ins, upd] = await db.batch([
    db.prepare('INSERT OR IGNORE INTO rate_limits (key, window_start, count) VALUES (?, ?, 0)').bind(key, windowStart),
    db
      .prepare(
        'UPDATE rate_limits SET count = CASE WHEN window_start = ? THEN count + 1 ELSE 1 END, window_start = ? WHERE key = ? RETURNING count',
      )
      .bind(windowStart, windowStart, key),
  ])
  void ins
  const row = (upd?.results?.[0] as { count?: number } | undefined) || {}
  return Number(row.count ?? 0) <= limit
}

export async function requireRateLimit(
  c: Context,
  db: D1Database,
  key: string,
  limit: number,
  windowSec: number,
): Promise<void> {
  const allowed = await allow(db, key, limit, windowSec)
  if (!allowed) {
    throw Object.assign(apiError(429, 'error.too_many_requests'), {
      message: translate('error.too_many_requests', localeOf(c)),
    })
  }
}

// ---------- guest auth: Authorization: Guest <base64url(email + "\n" + password)> ----------

export interface GuestCredentials {
  email: string
  password: string
}

export function parseGuestAuthHeader(header: string | null | undefined): GuestCredentials | null {
  if (!header) return null
  const match = /^Guest\s+(.+)$/i.exec(header.trim())
  if (!match) return null
  let text: string
  try {
    text = new TextDecoder().decode(b64urlDecode(match[1].trim()))
  } catch {
    return null
  }
  const idx = text.indexOf('\n')
  if (idx < 0) return null
  const email = text.slice(0, idx).trim().toLowerCase()
  const password = text.slice(idx + 1).trim()
  if (!email || !password) return null
  if (email.length > 320 || password.length > 256) return null
  return { email, password }
}

export function guestSecret(env: Env): string {
  return env.SESSION_SECRET || env.ADMIN_PASSWORD || 'ysyx-dev-secret'
}

export async function guestCredentials(
  c: Context,
  env: Env,
): Promise<{ email: string; passwordHash: string } | null> {
  const creds = parseGuestAuthHeader(c.req.header('Authorization'))
  if (!creds) return null
  const passwordHash = await hashGuestPassword(guestSecret(env), creds.email, creds.password)
  return { email: creds.email, passwordHash }
}

// ---------- admin auth ----------

export interface AdminRow {
  id: number
  username: string
  password_hash: string
  is_super: number
  created_at: string
  updated_at: string
}

export interface AdminIdentity {
  admin: AdminRow
  sessionId: number
  tokenHash: string
}

export const ADMIN_COOKIE = 'dj_admin'
const SESSION_TTL_SECONDS = 7 * 24 * 3600

function adminTokenFromRequest(c: Context): string {
  const auth = c.req.header('Authorization')
  if (auth && /^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, '').trim()
  const cookie = c.req.header('Cookie') || ''
  for (const part of cookie.split(';')) {
    const idx = part.indexOf('=')
    if (idx < 0) continue
    const name = part.slice(0, idx).trim()
    if (name === ADMIN_COOKIE) return decodeURIComponent(part.slice(idx + 1).trim())
  }
  return ''
}

export async function ensureBootstrapAdmin(env: Env): Promise<void> {
  const existing = await env.DB.prepare('SELECT id FROM admin_users LIMIT 1').first()
  if (existing) return
  const username = (env.ADMIN_USERNAME || 'admin').trim() || 'admin'
  const password = env.ADMIN_PASSWORD || 'admin123456'
  const hash = await hashPassword(password)
  const now = new Date().toISOString()
  await env.DB.prepare(
    'INSERT OR IGNORE INTO admin_users (username, password_hash, is_super, created_at, updated_at) VALUES (?, ?, 1, ?, ?)',
  )
    .bind(username, hash, now, now)
    .run()
}

export async function verifyAdminLogin(
  env: Env,
  username: string,
  password: string,
): Promise<AdminRow | null> {
  await ensureBootstrapAdmin(env)
  const row = await env.DB.prepare('SELECT * FROM admin_users WHERE username = ?').bind(username).first<AdminRow>()
  if (!row) return null
  const okPassword = await verifyPassword(password, row.password_hash)
  if (!okPassword) return null
  return row
}

export async function createAdminSession(
  env: Env,
  admin: AdminRow,
  c: Context,
): Promise<{ token: string; expiresAt: number }> {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32))
  let token = ''
  for (const b of tokenBytes) token += String.fromCharCode(b)
  token = btoa(token).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
  const tokenHash = await sha256Hex(token)
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000
  await env.DB.prepare(
    'INSERT INTO admin_sessions (admin_id, token_hash, expires_at, ip, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(admin.id, tokenHash, expiresAt, clientIp(c), (c.req.header('User-Agent') || '').slice(0, 255), new Date().toISOString())
    .run()
  // 顺手清理过期会话
  await env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').bind(Date.now()).run()
  return { token, expiresAt }
}

export function adminCookieHeader(token: string, maxAgeSeconds = SESSION_TTL_SECONDS): string {
  return `${ADMIN_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`
}

export async function getAdmin(c: Context, env: Env): Promise<AdminIdentity | null> {
  const token = adminTokenFromRequest(c)
  if (!token) return null
  const tokenHash = await sha256Hex(token)
  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, u.id, u.username, u.password_hash, u.is_super, u.created_at, u.updated_at
     FROM admin_sessions s JOIN admin_users u ON u.id = s.admin_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  )
    .bind(tokenHash, Date.now())
    .first<AdminRow & { session_id: number }>()
  if (!row) return null
  const { session_id, ...admin } = row
  return { admin, sessionId: session_id, tokenHash }
}

export function requireAdmin(): MiddlewareHandler<{ Bindings: Env; Variables: { admin: AdminIdentity } }> {
  return async (c, next) => {
    const identity = await getAdmin(c, c.env)
    if (!identity) {
      throw apiError(401, 'error.unauthorized')
    }
    c.set('admin', identity)
    await next()
  }
}

export async function destroyAdminSession(c: Context, env: Env): Promise<void> {
  const token = adminTokenFromRequest(c)
  if (!token) return
  const tokenHash = await sha256Hex(token)
  await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(tokenHash).run()
}

export async function changeAdminPassword(env: Env, adminId: number, current: string, next: string): Promise<boolean> {
  const row = await env.DB.prepare('SELECT * FROM admin_users WHERE id = ?').bind(adminId).first<AdminRow>()
  if (!row) return false
  const valid = await verifyPassword(current, row.password_hash)
  if (!valid) return false
  const hash = await hashPassword(next)
  await env.DB.prepare('UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .bind(hash, new Date().toISOString(), adminId)
    .run()
  // 使该管理员其他会话失效
  await env.DB.prepare('DELETE FROM admin_sessions WHERE admin_id = ?').bind(adminId).run()
  return true
}

// ---------- Cloudflare Turnstile ----------

export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

function isAllowedTurnstileVerifyUrl(raw: string): boolean {
  try {
    const u = new URL(raw)
    if (u.username || u.password) return false
    if (u.protocol === 'https:') return true
    // 仅允许本机 HTTP，方便本地用自建 mock 联调；线上只接受 HTTPS。
    return u.protocol === 'http:' && ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(u.hostname)
  } catch {
    return false
  }
}

export function turnstileSceneEnabled(captcha: Record<string, any> | null | undefined, scene: string): boolean {
  if (!captcha || String(captcha.provider || 'none').toLowerCase() !== 'turnstile') return false
  return Boolean(captcha.scenes && captcha.scenes[scene])
}

export async function verifyTurnstileToken(
  env: Env,
  captcha: Record<string, any> | null | undefined,
  token: string,
  remoteIp?: string,
): Promise<boolean> {
  const secret = String(captcha?.turnstile?.secret_key || env.TURNSTILE_SECRET_KEY || '').trim()
  if (!secret || !token) return false
  const configured = String(captcha?.turnstile?.verify_url || '').trim()
  const endpoint = configured && isAllowedTurnstileVerifyUrl(configured) ? configured : TURNSTILE_VERIFY_URL
  const form = new URLSearchParams()
  form.set('secret', secret)
  form.set('response', token)
  if (remoteIp) form.set('remoteip', remoteIp)
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return false
    const data = (await res.json().catch(() => null)) as { success?: boolean } | null
    return data?.success === true
  } catch {
    return false
  }
}

/** 按后台配置决定是否校验某个场景的 Turnstile token；未启用时直接放行。 */
export async function requireTurnstile(c: Context, body: any, scene: string): Promise<void> {
  const env = c.env as Env
  const captcha = await getCaptchaConfig(env)
  if (!turnstileSceneEnabled(captcha, scene)) return
  // 未配置 Site Key / Secret Key 时跳过校验，避免默认开启场景但缺密钥导致下单/查单/登录全部失败。
  if (!isTurnstileConfigured(captcha, env)) return
  const payload = body?.captcha_payload
  const raw = typeof payload?.turnstile_token === 'string'
    ? payload.turnstile_token
    : (typeof body?.turnstile_token === 'string' ? body.turnstile_token : '')
  const token = String(raw || '').trim()
  if (!token || token.length > 2048) throw apiError(400, 'error.captcha_failed')
  const passed = await verifyTurnstileToken(env, captcha, token, clientIp(c))
  if (!passed) throw apiError(400, 'error.captcha_failed')
}

export async function writeAudit(
  env: Env,
  c: Context,
  action: string,
  target = '',
  detail = '',
): Promise<void> {
  try {
    const identity = await getAdmin(c, env)
    await env.DB.prepare(
      'INSERT INTO audit_logs (admin_id, username, action, target, detail, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(identity?.admin.id || 0, identity?.admin.username || '', action, target, detail.slice(0, 1000), clientIp(c), new Date().toISOString())
      .run()
  } catch {
    // 审计写入失败不影响主流程
  }
}
