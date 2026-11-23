// AVK-FACE-V2-C02-6: the Face V2 broker transaction (AUTH-SSO-01 contract §2.1/§2.3).
// Same design as the WorldK relying party (worldk-web-auth-sso-01 lib/auth/broker/transaction.ts), with
// Face's own cookie name and signing context so the two products can never accept each other's cookie:
//   __Host-avk_face_tx = base64url(JSON{v,s,cv,r,iat,c}) "." base64url(HMAC-SHA256("avk_face_tx.v1." + payload))
// HttpOnly, Secure, SameSite=Lax, Path=/, Max-Age 600. The PKCE verifier never leaves the server/cookie.
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'

export const TX_COOKIE = '__Host-avk_face_tx'
export const TX_TTL_SECONDS = 600

export interface FaceTransaction {
  state: string
  verifier: string
  returnTo: string
  issuedAt: number
  correlationId: string
}

export const b64url = (buf: Buffer): string => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export function codeChallenge(verifier: string): string {
  return b64url(createHash('sha256').update(verifier).digest())
}

const sign = (payload: string, secret: string) => b64url(createHmac('sha256', secret).update(`avk_face_tx.v1.${payload}`).digest())

export function constantTimeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function newTransaction(returnTo: string, now: number, rand: (n: number) => Buffer = randomBytes): FaceTransaction {
  return { state: b64url(rand(32)), verifier: b64url(rand(32)), returnTo, issuedAt: Math.floor(now / 1000), correlationId: randomUUID() }
}

export function sealTransaction(tx: FaceTransaction, secret: string): string {
  const payload = b64url(Buffer.from(JSON.stringify({ v: 1, s: tx.state, cv: tx.verifier, r: tx.returnTo, iat: tx.issuedAt, c: tx.correlationId })))
  return `${payload}.${sign(payload, secret)}`
}

const B64URL_43 = /^[A-Za-z0-9_-]{43}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export type TransactionInspection =
  | { status: 'absent' }
  | { status: 'invalid' }
  | { status: 'expired' }
  | { status: 'ok'; tx: FaceTransaction }

export function inspectTransaction(value: string | undefined, secret: string, now: number): TransactionInspection {
  if (!value) return { status: 'absent' }
  if (value.length > 2048) return { status: 'invalid' }
  const dot = value.indexOf('.')
  if (dot <= 0 || dot !== value.lastIndexOf('.')) return { status: 'invalid' }
  const payload = value.slice(0, dot)
  if (!constantTimeEqual(value.slice(dot + 1), sign(payload, secret))) return { status: 'invalid' }
  let d: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'))
    if (!parsed || typeof parsed !== 'object') return { status: 'invalid' }
    d = parsed as Record<string, unknown>
  } catch {
    return { status: 'invalid' }
  }
  if (d.v !== 1 || typeof d.s !== 'string' || typeof d.cv !== 'string' || typeof d.r !== 'string' || typeof d.iat !== 'number' || typeof d.c !== 'string') return { status: 'invalid' }
  if (!B64URL_43.test(d.s) || !B64URL_43.test(d.cv) || !d.r.startsWith('/') || !UUID.test(d.c)) return { status: 'invalid' }
  const age = Math.floor(now / 1000) - d.iat
  if (age < -30 || age > TX_TTL_SECONDS) return { status: 'expired' }
  return { status: 'ok', tx: { state: d.s, verifier: d.cv, returnTo: d.r, issuedAt: d.iat, correlationId: d.c } }
}

export const TX_COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/', maxAge: TX_TTL_SECONDS }
export const TX_COOKIE_CLEAR = { ...TX_COOKIE_OPTIONS, maxAge: 0 }
