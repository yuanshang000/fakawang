import { afterEach, describe, expect, it, vi } from 'vitest'
import { TURNSTILE_VERIFY_URL, turnstileSceneEnabled, verifyTurnstileToken } from '../src/lib/auth'
import { defaultCaptchaConfig, isTurnstileConfigured, publicCaptchaConfig } from '../src/lib/settings'
import type { Env } from '../src/lib/core'

const env = {} as Env

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('turnstile config', () => {
  it('enables the guest and admin-login scenes by default, but stays inactive until keys are configured', () => {
    const defaults = defaultCaptchaConfig()
    expect(defaults.provider).toBe('turnstile')
    expect(defaults.scenes.login).toBe(true)
    expect(defaults.scenes.guest_create_order).toBe(true)
    expect(defaults.scenes.guest_order_lookup).toBe(true)
    expect(isTurnstileConfigured(defaults, {} as Env)).toBe(false)
    expect(publicCaptchaConfig(defaults, {} as Env).provider).toBe('none')
    expect(isTurnstileConfigured(defaults, { TURNSTILE_SITE_KEY: 'site-env', TURNSTILE_SECRET_KEY: 'secret-env' } as Env)).toBe(true)
    expect(publicCaptchaConfig(defaults, { TURNSTILE_SITE_KEY: 'site-env' } as Env).provider).toBe('none')
    expect(publicCaptchaConfig(defaults, { TURNSTILE_SITE_KEY: 'site-env', TURNSTILE_SECRET_KEY: 'secret-env' } as Env).provider).toBe('turnstile')
    expect(publicCaptchaConfig(defaults, { TURNSTILE_SITE_KEY: 'site-env', TURNSTILE_SECRET_KEY: 'secret-env' } as Env).turnstile.site_key).toBe('site-env')
  })

  it('only enables a scene when provider is turnstile and that scene is on', () => {
    const captcha = { ...defaultCaptchaConfig(), provider: 'turnstile', scenes: { guest_create_order: true } }
    expect(turnstileSceneEnabled(captcha, 'guest_create_order')).toBe(true)
    expect(turnstileSceneEnabled(captcha, 'login')).toBe(false)
    expect(turnstileSceneEnabled({ ...captcha, provider: 'none' }, 'guest_create_order')).toBe(false)
    expect(turnstileSceneEnabled(null, 'guest_create_order')).toBe(false)
  })

  it('never exposes secret_key or verify_url to the storefront', () => {
    const pub = publicCaptchaConfig({
      provider: 'turnstile',
      scenes: { guest_create_order: true },
      turnstile: {
        site_key: 'site-1',
        secret_key: 'secret-1',
        script_url: 'https://static.example.com/turnstile/api.js?render=explicit',
        verify_url: 'https://verify.example.com/siteverify',
      },
    })
    expect(pub).toEqual({
      provider: 'turnstile',
      scenes: { guest_create_order: true },
      turnstile: {
        site_key: 'site-1',
        script_url: 'https://static.example.com/turnstile/api.js?render=explicit',
      },
    })
    expect(JSON.stringify(pub)).not.toContain('secret-1')
    expect(JSON.stringify(pub)).not.toContain('verify.example.com')
  })
})

describe('verifyTurnstileToken', () => {
  const captcha = {
    provider: 'turnstile',
    scenes: { guest_create_order: true },
    turnstile: { site_key: 'site-1', secret_key: 'secret-1', script_url: '', verify_url: '' },
  }

  it('posts secret/response to the official siteverify endpoint and accepts success=true', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const ok = await verifyTurnstileToken(env, captcha, 'tok-1', '1.2.3.4')
    expect(ok).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as any[]
    expect(url).toBe(TURNSTILE_VERIFY_URL)
    expect(init.method).toBe('POST')
    expect(String(init.body)).toContain('secret=secret-1')
    expect(String(init.body)).toContain('response=tok-1')
    expect(String(init.body)).toContain('remoteip=1.2.3.4')
  })

  it('rejects when Cloudflare returns success=false, non-200, invalid JSON or throws', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: false }), { status: 200 })))
    expect(await verifyTurnstileToken(env, captcha, 'tok')).toBe(false)

    vi.stubGlobal('fetch', vi.fn(async () => new Response('err', { status: 502 })))
    expect(await verifyTurnstileToken(env, captcha, 'tok')).toBe(false)

    vi.stubGlobal('fetch', vi.fn(async () => new Response('not-json', { status: 200 })))
    expect(await verifyTurnstileToken(env, captcha, 'tok')).toBe(false)

    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network') }))
    expect(await verifyTurnstileToken(env, captcha, 'tok')).toBe(false)
  })

  it('rejects without calling out when secret or token is missing', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await verifyTurnstileToken(env, { ...captcha, turnstile: { ...captcha.turnstile, secret_key: '' } }, 'tok')).toBe(false)
    expect(await verifyTurnstileToken(env, captcha, '')).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('uses a configured verify_url but ignores non-https non-local hosts', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const custom = { ...captcha, turnstile: { ...captcha.turnstile, verify_url: 'https://verify.example.com/siteverify' } }
    expect(await verifyTurnstileToken(env, custom, 'tok')).toBe(true)
    expect((fetchMock.mock.calls[0] as any[])[0]).toBe('https://verify.example.com/siteverify')

    const bad = { ...captcha, turnstile: { ...captcha.turnstile, verify_url: 'http://verify.example.com/siteverify' } }
    expect(await verifyTurnstileToken(env, bad, 'tok')).toBe(true)
    expect((fetchMock.mock.calls[1] as any[])[0]).toBe(TURNSTILE_VERIFY_URL)
  })
})
