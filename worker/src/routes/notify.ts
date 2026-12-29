import { Hono } from 'hono'
import type { Env } from '../lib/core'
import { handleEpayNotify, handleEpusdtNotify } from '../lib/payments'

export const notifyRoutes = new Hono<{ Bindings: Env }>()

async function epayParams(c: any): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const [k, v] of new URL(c.req.url).searchParams.entries()) out[k] = v
  if (c.req.method === 'POST') {
    try {
      const body = await c.req.parseBody()
      for (const [k, v] of Object.entries(body)) {
        if (typeof v === 'string') out[k] = v
      }
    } catch {
      /* ignore */
    }
  }
  return out
}

async function epayNotify(c: any): Promise<Response> {
  const params = await epayParams(c)
  const outcome = await handleEpayNotify(c.env, params)
  return new Response(outcome.body, { status: outcome.httpStatus, headers: { 'Content-Type': outcome.contentType } })
}

notifyRoutes.on(['GET', 'POST'], '/notify/epay', epayNotify)
notifyRoutes.on(['GET', 'POST'], '/callback/epay', epayNotify)

notifyRoutes.post('/notify/epusdt', async (c) => {
  const data = await c.req.json().catch(() => ({}))
  const outcome = await handleEpusdtNotify(c.env, data && typeof data === 'object' ? data : {})
  return new Response(outcome.body, { status: outcome.httpStatus, headers: { 'Content-Type': outcome.contentType } })
})

notifyRoutes.post('/callback/epusdt', async (c) => {
  const data = await c.req.json().catch(() => ({}))
  const outcome = await handleEpusdtNotify(c.env, data && typeof data === 'object' ? data : {})
  return new Response(outcome.body, { status: outcome.httpStatus, headers: { 'Content-Type': outcome.contentType } })
})
