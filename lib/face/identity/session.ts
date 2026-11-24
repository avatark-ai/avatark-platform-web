// AVK-FACE-V2-C03-0 (Track I): Face server-side session architecture. LOCAL DESIGN AGAINST TEST DOUBLES.
//
// Not wired: BROKER_INTEGRATION_ENABLED stays false, selectIdentityAdapter() still reads no session, and no
// store implementation exists outside tests (session.testDoubles.ts). Nothing here talks to Identity,
// Supabase or any host. This module fixes the contract C03-2 must implement (VP01-I §5, C02-J I-3).
//
// Design:
//   * The browser holds only an opaque, HMAC-sealed session id in a host-only `__Host-` cookie (HttpOnly,
//     Secure, SameSite=Lax, Path=/, no Domain). No token, profile or user id ever reaches browser JS.
//   * The session record lives server-side in a SessionStore. A forged or tampered cookie is rejected before
//     the store is consulted; an unreadable store fails CLOSED to signed-out (never to signed-in).
//   * Lifetimes: idle 7 days, absolute 30 days (the Platform auth-cookie cap, lib/supabase/cookiePolicy.ts,
//     reconciled in C03-0). Expiry yields the Passport `expired` state (no personal data, C01-F §3).
//   * Sign-in always rotates the id (session-fixation defence) and revokes the previous one.
//   * Local sign-out revokes this session; global sign-out revokes every Face session of the subject and asks
//     Identity to revoke upstream through a port (contract only: R-4.5 / I-6). An upstream failure still signs
//     the visitor out locally and is audited (`auth.upstream_revoke_failed`, as in CinemaK 94072d3).
//   * Every decision emits a PII-free audit event (event name, outcome, correlation id, time).
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { faceReturnPath } from './returnPath.ts'

export const SESSION_COOKIE = '__Host-avk_face_session'
export const SESSION_IDLE_SECONDS = 7 * 24 * 3600
/** Equal to the Platform auth-cookie cap (lib/supabase/cookiePolicy.ts, 30 days). */
export const SESSION_ABSOLUTE_SECONDS = 30 * 24 * 3600
const CONTEXT = 'avk_face_session.v1.'

export interface SessionRecord {
  readonly sid: string
  /** Identity subject (`sub`), pseudonymous. */
  readonly subject: string
  readonly displayName: string | null
  readonly issuedAt: number
  readonly lastSeenAt: number
  readonly revoked: boolean
}

/** Server-side storage port. C03-2 provides the real implementation; tests use an in-memory double. */
export interface SessionStore {
  create(record: SessionRecord): Promise<void>
  get(sid: string): Promise<SessionRecord | null>
  touch(sid: string, now: number): Promise<void>
  revoke(sid: string): Promise<void>
  revokeAllForSubject(subject: string): Promise<number>
}

/** Identity upstream revocation port (global sign-out contract, R-4.5 / I-6). */
export interface UpstreamRevocation {
  revoke(subject: string, correlationId: string): Promise<'ok' | 'failed'>
}

export type AuditEvent =
  | 'auth.session.established' | 'auth.session.rotated' | 'auth.session.expired' | 'auth.session.revoked_seen'
  | 'auth.session.forged_cookie' | 'auth.session.store_unavailable' | 'auth.signout.local' | 'auth.signout.global'
  | 'auth.upstream_revoke_failed'

export interface AuditRecord {
  readonly event: AuditEvent
  readonly correlationId: string
  readonly at: number
  /** Count of sessions affected (global sign-out), never an identifier. */
  readonly count?: number
}
export type AuditSink = (r: AuditRecord) => void

const b64url = (b: Buffer) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const mac = (sid: string, secret: string) => b64url(createHmac('sha256', secret).update(CONTEXT + sid).digest())
const eq = (a: string, b: string) => { const x = Buffer.from(a); const y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }
const SID = /^[A-Za-z0-9_-]{43}$/

export function sealSessionId(sid: string, secret: string): string {
  return `${sid}.${mac(sid, secret)}`
}

/** Returns the session id if the cookie value is well-formed and its MAC verifies; otherwise null. */
export function openSessionCookie(value: string | undefined, secret: string): string | null {
  if (typeof value !== 'string' || value.length > 200) return null
  const i = value.indexOf('.')
  if (i <= 0) return null
  const sid = value.slice(0, i)
  if (!SID.test(sid)) return null
  return eq(value.slice(i + 1), mac(sid, secret)) ? sid : null
}

/** Set-Cookie for a session: host-only __Host- cookie, never readable by browser JS. */
export function sessionCookieHeader(sealed: string, maxAgeSeconds: number): string {
  const age = Math.max(0, Math.min(Math.floor(maxAgeSeconds), SESSION_ABSOLUTE_SECONDS))
  return `${SESSION_COOKIE}=${sealed}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`
}
export const CLEAR_SESSION_COOKIE = `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`

export type SessionRead =
  | { readonly state: 'none' }
  | { readonly state: 'active'; readonly subject: string; readonly displayName: string | null; readonly setCookie?: string }
  | { readonly state: 'expired'; readonly setCookie: string }
  | { readonly state: 'signed-out'; readonly setCookie: string }

interface Deps { readonly store: SessionStore; readonly secret: string; readonly audit: AuditSink; readonly now: number; readonly correlationId: string }

/** Reads the session for a request. Fails closed: any doubt -> not signed in, and the cookie is cleared. */
export async function readSession(cookieValue: string | undefined, d: Deps): Promise<SessionRead> {
  if (cookieValue === undefined) return { state: 'none' }
  const ev = (event: AuditEvent) => d.audit({ event, correlationId: d.correlationId, at: d.now })
  const sid = openSessionCookie(cookieValue, d.secret)
  if (!sid) { ev('auth.session.forged_cookie'); return { state: 'signed-out', setCookie: CLEAR_SESSION_COOKIE } }
  let rec: SessionRecord | null
  try {
    rec = await d.store.get(sid)
  } catch {
    ev('auth.session.store_unavailable')
    return { state: 'signed-out', setCookie: CLEAR_SESSION_COOKIE }
  }
  if (!rec || rec.revoked) { ev('auth.session.revoked_seen'); return { state: 'signed-out', setCookie: CLEAR_SESSION_COOKIE } }
  const nowS = Math.floor(d.now / 1000)
  if (nowS - rec.issuedAt >= SESSION_ABSOLUTE_SECONDS || nowS - rec.lastSeenAt >= SESSION_IDLE_SECONDS) {
    ev('auth.session.expired')
    try { await d.store.revoke(sid) } catch { /* the cookie is cleared regardless */ }
    return { state: 'expired', setCookie: CLEAR_SESSION_COOKIE }
  }
  try { await d.store.touch(sid, nowS) } catch { /* touching is best-effort; the read itself succeeded */ }
  return { state: 'active', subject: rec.subject, displayName: rec.displayName }
}

/**
 * Called by the broker callback after a verified sign-in (C03-2). Always issues a NEW id and revokes the id
 * the visitor arrived with, if any (session fixation). Returns the Set-Cookie to send.
 */
export async function establishSession(
  principal: { subject: string; displayName: string | null },
  previousCookie: string | undefined,
  d: Deps,
  rand: (n: number) => Buffer = randomBytes,
): Promise<{ setCookie: string; sid: string }> {
  if (!principal.subject) throw new Error('subject required')
  const prior = openSessionCookie(previousCookie, d.secret)
  if (prior) { try { await d.store.revoke(prior) } catch { /* new session is still issued */ } }
  const sid = b64url(rand(32))
  const nowS = Math.floor(d.now / 1000)
  await d.store.create({ sid, subject: principal.subject, displayName: principal.displayName, issuedAt: nowS, lastSeenAt: nowS, revoked: false })
  d.audit({ event: prior ? 'auth.session.rotated' : 'auth.session.established', correlationId: d.correlationId, at: d.now })
  return { setCookie: sessionCookieHeader(sealSessionId(sid, d.secret), SESSION_ABSOLUTE_SECONDS), sid }
}

/** Local sign-out: revoke this session only, clear the cookie, return to a validated Face path. */
export async function signOutLocal(cookieValue: string | undefined, next: string | null, d: Deps): Promise<{ setCookie: string; location: string }> {
  const sid = openSessionCookie(cookieValue, d.secret)
  if (sid) { try { await d.store.revoke(sid) } catch { /* cookie still cleared */ } }
  d.audit({ event: 'auth.signout.local', correlationId: d.correlationId, at: d.now })
  return { setCookie: CLEAR_SESSION_COOKIE, location: faceReturnPath(next, '/') }
}

/**
 * Global sign-out: revoke every Face session of the subject, then ask Identity to revoke upstream. The visitor
 * is signed out locally whatever upstream answers; an upstream failure is audited, never hidden.
 */
export async function signOutGlobal(
  cookieValue: string | undefined, next: string | null, upstream: UpstreamRevocation, d: Deps,
): Promise<{ setCookie: string; location: string; upstream: 'ok' | 'failed' | 'skipped' }> {
  const sid = openSessionCookie(cookieValue, d.secret)
  let subject: string | null = null
  if (sid) { try { subject = (await d.store.get(sid))?.subject ?? null } catch { subject = null } }
  let result: 'ok' | 'failed' | 'skipped' = 'skipped'
  if (subject) {
    let count = 0
    try { count = await d.store.revokeAllForSubject(subject) } catch { count = 0 }
    d.audit({ event: 'auth.signout.global', correlationId: d.correlationId, at: d.now, count })
    try { result = await upstream.revoke(subject, d.correlationId) } catch { result = 'failed' }
    if (result === 'failed') d.audit({ event: 'auth.upstream_revoke_failed', correlationId: d.correlationId, at: d.now })
  } else {
    d.audit({ event: 'auth.signout.local', correlationId: d.correlationId, at: d.now })
  }
  return { setCookie: CLEAR_SESSION_COOKIE, location: faceReturnPath(next, '/'), upstream: result }
}

/** Maps broker callback outcomes (broker.ts) to audit events and visitor-safe error keys (copy is C03-2). */
export const CALLBACK_AUDIT: Readonly<Record<string, { event: string; visitorError: string | null }>> = Object.freeze({
  SIGNED_IN: { event: 'auth.signin.succeeded', visitorError: null },
  DISABLED: { event: 'auth.signin.disabled', visitorError: 'signin_not_connected' },
  NO_TRANSACTION: { event: 'auth.signin.rejected_transaction', visitorError: 'signin_retry' },
  ISS_MISMATCH: { event: 'auth.signin.rejected_issuer', visitorError: 'signin_retry' },
  STATE_MISMATCH: { event: 'auth.signin.rejected_state', visitorError: 'signin_retry' },
  CANCELLED: { event: 'auth.signin.cancelled', visitorError: null },
  PROVIDER_ERROR: { event: 'auth.signin.provider_error', visitorError: 'signin_incomplete' },
  BAD_REQUEST: { event: 'auth.signin.bad_request', visitorError: 'signin_incomplete' },
  REDEEM_FAILED: { event: 'auth.signin.redeem_failed', visitorError: 'signin_incomplete' },
  NOT_CONFIGURED: { event: 'auth.signin.not_configured', visitorError: 'signin_not_connected' },
  SESSION_FAILED: { event: 'auth.signin.session_failed', visitorError: 'signin_incomplete' },
  SUBJECT_MISMATCH: { event: 'auth.signin.subject_mismatch', visitorError: 'signin_different_account' },
})
