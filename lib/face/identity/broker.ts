// AVK-FACE-V2-C02-6: Face V2 as an AvatarK Identity broker RELYING PARTY (C01-E §4).
//
// There is NO second authentication implementation here: no sign-in form, no direct Supabase OTP or
// OAuth sign-in call, no browser Supabase client. Face starts sign-in by redirecting to Identity's
// /broker/authorize and finishes it by redeeming the code server-to-server; the session itself is
// established by verifyOtp(token_hash) on a server-side client (injected; not built in C02).
//
// DISABLED INTEGRATION BOUNDARY (owner C02 §8): BROKER_INTEGRATION_ENABLED is a code constant. No
// environment variable can turn the broker on; while it is false, brokerConfig() returns null and the
// routes answer "not connected" without contacting any host. Enabling it is a C03 owner gate (C02-J):
// the Identity broker is unpushed/undeployed, migration 050 is unapplied and no Face client is registered.
import { codeChallenge, constantTimeEqual, inspectTransaction, newTransaction, sealTransaction } from './transaction.ts'
import { faceReturnPath } from './returnPath.ts'

export const BROKER_INTEGRATION_ENABLED = false as boolean

export const BROKER_START_PATH = '/auth/broker/start'
export const BROKER_CALLBACK_PATH = '/auth/broker/callback'

/**
 * Exact registered redirect URIs Face may present. The only Face/Platform client declared in the proposed
 * @avatark/sso-contracts 0.3.0 registry is `platform-local` (C01-E row 12). Hosted clients are `planned`
 * with no URIs, so none is listed. An env value outside this list is refused.
 */
export const REGISTERED_REDIRECT_URIS: readonly string[] = Object.freeze(['http://localhost:3002/auth/broker/callback'])

export interface BrokerConfig {
  /** Face's own origin (the callback host). */
  readonly faceOrigin: string
  /** AvatarK Identity origin; also the expected `iss`. */
  readonly identityOrigin: string
  /** Server-to-server token endpoint (the token deployment, not the UI origin). */
  readonly tokenUrl: string
  readonly clientId: string
  readonly clientSecret: string
  readonly redirectUri: string
  readonly txSecret: string
}

const httpsOrLocal = (v: string | undefined) => {
  if (!v) return false
  try {
    const u = new URL(v)
    return (u.protocol === 'https:' || (u.protocol === 'http:' && u.hostname === 'localhost')) && !u.username && !u.password && !u.hash && !u.search
  } catch {
    return false
  }
}

/** Builds a validated config from server-only env, or null (fail closed). Always null while disabled. */
export function brokerConfig(env: Record<string, string | undefined> = process.env, enabled: boolean = BROKER_INTEGRATION_ENABLED): BrokerConfig | null {
  if (!enabled) return null
  const cfg = {
    faceOrigin: env.FACE_ORIGIN ?? '',
    identityOrigin: env.FACE_IDENTITY_ORIGIN ?? '',
    tokenUrl: env.FACE_BROKER_TOKEN_URL ?? '',
    clientId: env.FACE_BROKER_CLIENT_ID ?? '',
    clientSecret: env.FACE_BROKER_CLIENT_SECRET ?? '',
    redirectUri: env.FACE_BROKER_REDIRECT_URI ?? '',
    txSecret: env.FACE_AUTH_TX_SECRET ?? '',
  }
  if (![cfg.faceOrigin, cfg.identityOrigin, cfg.tokenUrl].every(httpsOrLocal)) return null
  if (new URL(cfg.faceOrigin).origin !== cfg.faceOrigin || new URL(cfg.identityOrigin).origin !== cfg.identityOrigin) return null
  if (!REGISTERED_REDIRECT_URIS.includes(cfg.redirectUri)) return null
  if (cfg.redirectUri !== new URL(BROKER_CALLBACK_PATH, cfg.faceOrigin).toString()) return null
  if (!/^[a-z0-9-]{3,64}$/.test(cfg.clientId) || cfg.clientSecret.length < 32 || cfg.txSecret.length < 32) return null
  return Object.freeze(cfg)
}

export type StartDecision =
  | { kind: 'DISABLED'; returnTo: string }
  | { kind: 'CANONICALIZE'; location: string }
  | { kind: 'AUTHORIZE'; location: string; txCookieValue: string }

/** Begin sign-in. The intended destination (`next`) is sealed in the transaction and never sent to Identity. */
export function startSignIn(requestUrl: URL, origin: string, cfg: BrokerConfig | null, now: number, rand?: (n: number) => Buffer): StartDecision {
  const returnTo = faceReturnPath(requestUrl.searchParams.get('next'))
  if (!cfg) return { kind: 'DISABLED', returnTo }
  if (origin !== cfg.faceOrigin) {
    const canonical = new URL(BROKER_START_PATH, cfg.faceOrigin)
    canonical.searchParams.set('next', returnTo)
    return { kind: 'CANONICALIZE', location: canonical.toString() }
  }
  const tx = newTransaction(returnTo, now, rand)
  const authorize = new URL('/broker/authorize', cfg.identityOrigin)
  authorize.searchParams.set('client_id', cfg.clientId)
  authorize.searchParams.set('redirect_uri', cfg.redirectUri)
  authorize.searchParams.set('state', tx.state)
  authorize.searchParams.set('code_challenge', codeChallenge(tx.verifier))
  authorize.searchParams.set('code_challenge_method', 'S256')
  return { kind: 'AUTHORIZE', location: authorize.toString(), txCookieValue: sealTransaction(tx, cfg.txSecret) }
}

export interface BrokerGrant {
  readonly tokenHash: string
  readonly type: 'magiclink'
  readonly sub: string
}
export type RedeemResult = { ok: true; grant: BrokerGrant } | { ok: false }

export interface SessionClient {
  verifyOtp(p: { token_hash: string; type: 'magiclink' }): Promise<{ data: { user: { id: string } | null } | null; error: { message: string } | null }>
  signOut(p: { scope: 'local' }): Promise<unknown>
}

export type CallbackOutcome =
  | 'SIGNED_IN' | 'DISABLED' | 'NO_TRANSACTION' | 'ISS_MISMATCH' | 'STATE_MISMATCH' | 'CANCELLED'
  | 'PROVIDER_ERROR' | 'BAD_REQUEST' | 'REDEEM_FAILED' | 'NOT_CONFIGURED' | 'SESSION_FAILED' | 'SUBJECT_MISMATCH'

export interface CallbackResult {
  readonly outcome: CallbackOutcome
  /** Same-origin path to 303 to: the sealed destination when trusted, otherwise `/`. */
  readonly location: string
}

const CODE = /^[A-Za-z0-9_-]{16,512}$/

/**
 * Finish sign-in. Order (tested): transaction -> iss -> state (constant time) BEFORE any network call;
 * provider errors; code shape; redeem; verifyOtp on Face's own server client; sub === session user id.
 * The route clears the transaction cookie on every outcome.
 */
export async function completeCallback(
  url: URL,
  txCookie: string | undefined,
  cfg: BrokerConfig | null,
  deps: { redeem: (code: string, verifier: string) => Promise<RedeemResult>; session: SessionClient | null },
  now: number,
): Promise<CallbackResult> {
  if (!cfg) return { outcome: 'DISABLED', location: '/' }
  const inspected = inspectTransaction(txCookie, cfg.txSecret, now)
  if (inspected.status !== 'ok') return { outcome: 'NO_TRANSACTION', location: '/' }
  const tx = inspected.tx
  const q = url.searchParams
  if (q.getAll('iss').length !== 1 || q.get('iss') !== cfg.identityOrigin) return { outcome: 'ISS_MISMATCH', location: '/' }
  const state = q.get('state')
  if (q.getAll('state').length !== 1 || !state || !constantTimeEqual(state, tx.state)) return { outcome: 'STATE_MISMATCH', location: '/' }

  const back = (outcome: CallbackOutcome): CallbackResult => ({ outcome, location: faceReturnPath(tx.returnTo) })
  const error = q.get('error')
  const code = q.get('code')
  if (error) return code ? back('BAD_REQUEST') : error === 'access_denied' ? back('CANCELLED') : back('PROVIDER_ERROR')
  if (!code || !CODE.test(code) || q.getAll('code').length !== 1) return back('BAD_REQUEST')
  if (!deps.session) return back('NOT_CONFIGURED')
  const redeemed = await deps.redeem(code, tx.verifier)
  if (!redeemed.ok) return back('REDEEM_FAILED')
  let verified: Awaited<ReturnType<SessionClient['verifyOtp']>>
  try {
    verified = await deps.session.verifyOtp({ token_hash: redeemed.grant.tokenHash, type: redeemed.grant.type })
  } catch {
    return back('SESSION_FAILED')
  }
  if (verified.error || !verified.data?.user) return back('SESSION_FAILED')
  if (verified.data.user.id !== redeemed.grant.sub) {
    await Promise.resolve(deps.session.signOut({ scope: 'local' })).catch(() => undefined)
    return back('SUBJECT_MISMATCH')
  }
  return back('SIGNED_IN')
}

/** Server-to-server code redemption (client_secret_basic). Never logs the code, verifier or token hash. */
export async function redeemCode(cfg: BrokerConfig, code: string, verifier: string, fetcher: typeof fetch = fetch): Promise<RedeemResult> {
  try {
    const res = await fetcher(cfg.tokenUrl, {
      method: 'POST',
      headers: {
        authorization: `Basic ${Buffer.from(`${encodeURIComponent(cfg.clientId)}:${encodeURIComponent(cfg.clientSecret)}`).toString('base64')}`,
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json',
      },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: cfg.redirectUri }).toString(),
      redirect: 'error',
      cache: 'no-store',
    })
    if (!res.ok) return { ok: false }
    const j = (await res.json()) as Record<string, unknown>
    if (typeof j.token_hash !== 'string' || j.type !== 'magiclink' || typeof j.sub !== 'string' || j.iss !== cfg.identityOrigin) return { ok: false }
    return { ok: true, grant: { tokenHash: j.token_hash, type: 'magiclink', sub: j.sub } }
  } catch {
    return { ok: false }
  }
}

/** The broker never receives the destination; the start URL carries it only on Face's own origin. */
export function signInHref(next: string): string {
  return `${BROKER_START_PATH}?next=${encodeURIComponent(faceReturnPath(next, '/'))}`
}
