// AVK-FACE-V2-C02-6: shared response builders for the broker relying-party Route Handlers.
// Pure (no next/* imports) so they are unit-testable. Every response is no-store and noindex.
import { SECURITY_HEADERS } from '../../release/securityHeaders.ts'
import { TX_COOKIE, TX_COOKIE_CLEAR, TX_COOKIE_OPTIONS } from './transaction.ts'
import { completeCallback, redeemCode, startSignIn, type BrokerConfig } from './broker.ts'

function baseHeaders(): Headers {
  const h = new Headers({ 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer' })
  for (const s of SECURITY_HEADERS) h.set(s.key, s.value)
  return h
}

function cookieHeader(value: string, opts: typeof TX_COOKIE_OPTIONS): string {
  return `${TX_COOKIE}=${value}; Path=${opts.path}; Max-Age=${opts.maxAge}; HttpOnly; Secure; SameSite=Lax`
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

/** 503 page shown while the broker boundary is closed. Static markup; `returnTo` is already sanitised and escaped. */
export function notConnectedResponse(returnTo: string): Response {
  const h = baseHeaders()
  h.set('content-type', 'text/html; charset=utf-8')
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign-in not connected — AvatarK</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#070d0b;color:#f4f1ea;font:16px/1.6 system-ui,sans-serif}main{max-width:34rem;padding:24px}a{color:#e6b86a}</style></head><body><main><h1>Sign-in is not connected yet</h1><p>Signing in to AvatarK is handled by AvatarK Identity. That connection is not switched on in this build, so you have not been signed in and nothing was sent anywhere.</p><p><a href="${escapeHtml(returnTo)}">Return to where you were</a></p></main></body></html>`
  return new Response(body, { status: 503, headers: h })
}

function redirect(location: string, setCookie?: string): Response {
  const h = baseHeaders()
  h.set('location', location)
  if (setCookie) h.append('set-cookie', setCookie)
  return new Response(null, { status: 303, headers: h })
}

export function requestOrigin(headers: Headers, fallback: URL): string {
  const host = (headers.get('x-forwarded-host') ?? headers.get('host') ?? fallback.host).split(',')[0].trim()
  const proto = (headers.get('x-forwarded-proto') ?? fallback.protocol.replace(/:$/, '')).split(',')[0].trim()
  return `${proto}://${host}`
}

export function handleStart(request: Request, cfg: BrokerConfig | null, now = Date.now()): Response {
  const url = new URL(request.url)
  const d = startSignIn(url, requestOrigin(request.headers, url), cfg, now)
  if (d.kind === 'DISABLED') return notConnectedResponse(d.returnTo)
  if (d.kind === 'CANONICALIZE') return redirect(d.location)
  return redirect(d.location, cookieHeader(d.txCookieValue, TX_COOKIE_OPTIONS))
}

export async function handleCallback(request: Request, cfg: BrokerConfig | null, now = Date.now()): Promise<Response> {
  const url = new URL(request.url)
  const tx = parseCookie(request.headers.get('cookie'), TX_COOKIE)
  const result = await completeCallback(url, tx, cfg, {
    redeem: (code, verifier) => (cfg ? redeemCode(cfg, code, verifier) : Promise.resolve({ ok: false as const })),
    // No server-side Face session store exists in C02 (C02-J): the callback stops at NOT_CONFIGURED.
    session: null,
  }, now)
  return redirect(result.location, cookieHeader('', TX_COOKIE_CLEAR))
}

export function parseCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim()
  }
  return undefined
}
