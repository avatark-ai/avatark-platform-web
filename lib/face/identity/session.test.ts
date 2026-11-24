// AVK-FACE-V2-C03-0 (Track I): Face session architecture against test doubles. No host is contacted.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  CALLBACK_AUDIT, CLEAR_SESSION_COOKIE, SESSION_ABSOLUTE_SECONDS, SESSION_COOKIE, SESSION_IDLE_SECONDS,
  establishSession, openSessionCookie, readSession, sealSessionId, sessionCookieHeader, signOutGlobal, signOutLocal,
  type AuditRecord,
} from './session.ts'
import { FakeUpstream, InMemorySessionStore } from './session.testDoubles.ts'
import { BROKER_INTEGRATION_ENABLED } from './broker.ts'
import { FIXTURE_IDENTITY_ENABLED } from './adapter.ts'

const SECRET = 's'.repeat(48)
const T0 = Date.UTC(2026, 10, 24, 12, 0, 0)
const cookieValue = (setCookie: string) => setCookie.split(';')[0].slice(SESSION_COOKIE.length + 1)
function deps(now = T0) {
  const store = new InMemorySessionStore()
  const events: AuditRecord[] = []
  return { store, events, d: { store, secret: SECRET, audit: (r: AuditRecord) => events.push(r), now, correlationId: 'corr-1' } }
}

test('I-S1: the session cookie is __Host-, HttpOnly, Secure, SameSite=Lax, Path=/, no Domain, capped at 30 days', async () => {
  const { d } = deps()
  const { setCookie } = await establishSession({ subject: 'sub-1', displayName: 'Ada' }, undefined, d)
  assert.match(setCookie, /^__Host-avk_face_session=[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}; Path=\/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax$/)
  assert.ok(!/Domain=/i.test(setCookie))
  assert.equal(SESSION_ABSOLUTE_SECONDS, 30 * 24 * 3600, 'equals the Platform auth-cookie cap')
  assert.match(sessionCookieHeader('x', 10 ** 9), /Max-Age=2592000;/, 'never longer than the cap')
  assert.match(CLEAR_SESSION_COOKIE, /Max-Age=0; HttpOnly; Secure; SameSite=Lax$/)
})

test('I-S2: the cookie carries only an opaque, sealed id -- no subject, name or token', async () => {
  const { d } = deps()
  const { setCookie } = await establishSession({ subject: 'sub-1', displayName: 'Ada Lovelace' }, undefined, d)
  assert.ok(!/sub-1|Ada|Lovelace/.test(setCookie))
  const v = cookieValue(setCookie)
  assert.ok(openSessionCookie(v, SECRET))
  assert.equal(openSessionCookie(v, 'other'.repeat(10)), null, 'another secret cannot open it')
})

test('I-S3: active session reads the principal and touches lastSeen; no cookie means none', async () => {
  const { d, store } = deps()
  const { setCookie, sid } = await establishSession({ subject: 'sub-1', displayName: 'Ada' }, undefined, d)
  assert.deepEqual(await readSession(undefined, d), { state: 'none' })
  const later = { ...d, now: T0 + 3600_000 }
  assert.deepEqual(await readSession(cookieValue(setCookie), later), { state: 'active', subject: 'sub-1', displayName: 'Ada' })
  assert.equal(store.records.get(sid)!.lastSeenAt, Math.floor((T0 + 3600_000) / 1000))
})

test('I-S4: forged, tampered or malformed cookies are rejected before the store is read, and cleared', async () => {
  const { d, store, events } = deps()
  const { setCookie } = await establishSession({ subject: 'sub-1', displayName: null }, undefined, d)
  const v = cookieValue(setCookie)
  store.failing = true // proves the store is never consulted for these
  for (const bad of [v.slice(0, -1) + (v.endsWith('A') ? 'B' : 'A'), 'x'.repeat(43) + '.' + 'y'.repeat(43), 'nodot', '', '.'.repeat(300), `${v}.extra`]) {
    const r = await readSession(bad, d)
    assert.equal(r.state, 'signed-out', bad.slice(0, 20))
  }
  assert.ok(events.filter((e) => e.event === 'auth.session.forged_cookie').length >= 5)
})

test('I-S5: idle (7 d) and absolute (30 d) expiry give the Passport `expired` state, revoke the record, clear the cookie', async () => {
  const idle = deps()
  const a = await establishSession({ subject: 'sub-1', displayName: null }, undefined, idle.d)
  const r1 = await readSession(cookieValue(a.setCookie), { ...idle.d, now: T0 + SESSION_IDLE_SECONDS * 1000 })
  assert.deepEqual(r1, { state: 'expired', setCookie: CLEAR_SESSION_COOKIE })
  assert.equal(idle.store.records.get(a.sid)!.revoked, true)
  const abs = deps()
  const b = await establishSession({ subject: 'sub-1', displayName: null }, undefined, abs.d)
  for (let day = 6; day < 30; day += 6) await readSession(cookieValue(b.setCookie), { ...abs.d, now: T0 + day * 86400_000 }) // stays active by touching
  const r2 = await readSession(cookieValue(b.setCookie), { ...abs.d, now: T0 + SESSION_ABSOLUTE_SECONDS * 1000 })
  assert.equal(r2.state, 'expired')
})

test('I-S6: a store failure fails CLOSED (signed out), never open', async () => {
  const { d, store, events } = deps()
  const { setCookie } = await establishSession({ subject: 'sub-1', displayName: null }, undefined, d)
  store.failing = true
  assert.deepEqual(await readSession(cookieValue(setCookie), d), { state: 'signed-out', setCookie: CLEAR_SESSION_COOKIE })
  assert.ok(events.some((e) => e.event === 'auth.session.store_unavailable'))
})

test('I-S7: sign-in rotates the id and revokes the one the visitor arrived with (session fixation)', async () => {
  const { d, store, events } = deps()
  const first = await establishSession({ subject: 'sub-1', displayName: null }, undefined, d)
  const second = await establishSession({ subject: 'sub-1', displayName: null }, cookieValue(first.setCookie), d)
  assert.notEqual(first.sid, second.sid)
  assert.equal(store.records.get(first.sid)!.revoked, true)
  assert.equal((await readSession(cookieValue(first.setCookie), d)).state, 'signed-out')
  assert.ok(events.some((e) => e.event === 'auth.session.rotated'))
})

test('I-S8: local sign-out revokes only this session and returns to a validated Face path', async () => {
  const { d, store } = deps()
  const a = await establishSession({ subject: 'sub-1', displayName: null }, undefined, d)
  const b = await establishSession({ subject: 'sub-1', displayName: null }, undefined, d) // another device
  const out = await signOutLocal(cookieValue(a.setCookie), '/worlds?q=forest', d)
  assert.deepEqual(out, { setCookie: CLEAR_SESSION_COOKIE, location: '/worlds?q=forest' })
  assert.equal(store.records.get(a.sid)!.revoked, true)
  assert.equal(store.records.get(b.sid)!.revoked, false)
  for (const hostile of ['https://evil.example', '//evil.example', '/founder', '/auth/broker/start', '/my-journey?token=x']) {
    assert.ok(['/', '/my-journey'].includes((await signOutLocal(undefined, hostile, d)).location), hostile)
  }
})

test('I-S9: global sign-out revokes every session of the subject and asks Identity upstream; failure is audited, visitor still signed out', async () => {
  const ok = deps()
  const a = await establishSession({ subject: 'sub-1', displayName: null }, undefined, ok.d)
  const b = await establishSession({ subject: 'sub-1', displayName: null }, undefined, ok.d)
  const other = await establishSession({ subject: 'sub-2', displayName: null }, undefined, ok.d)
  const up = new FakeUpstream('ok')
  const r = await signOutGlobal(cookieValue(a.setCookie), null, up, ok.d)
  assert.equal(r.upstream, 'ok')
  assert.deepEqual(up.calls, ['sub-1'])
  assert.equal(ok.store.records.get(b.sid)!.revoked, true)
  assert.equal(ok.store.records.get(other.sid)!.revoked, false)
  assert.equal(ok.events.find((e) => e.event === 'auth.signout.global')!.count, 2)
  for (const answer of ['failed', 'throw'] as const) {
    const f = deps()
    const s = await establishSession({ subject: 'sub-1', displayName: null }, undefined, f.d)
    const res = await signOutGlobal(cookieValue(s.setCookie), null, new FakeUpstream(answer), f.d)
    assert.equal(res.upstream, 'failed')
    assert.equal(res.setCookie, CLEAR_SESSION_COOKIE)
    assert.ok(f.events.some((e) => e.event === 'auth.upstream_revoke_failed'))
  }
})

test('I-S10: audit events carry no identifier, name or token', async () => {
  const { d, events } = deps()
  const s = await establishSession({ subject: 'sub-secret-1', displayName: 'Ada' }, undefined, d)
  await readSession(cookieValue(s.setCookie), d)
  await signOutGlobal(cookieValue(s.setCookie), null, new FakeUpstream('failed'), d)
  const text = JSON.stringify(events)
  assert.ok(!/sub-secret-1|Ada|avk_face_session=/.test(text))
  for (const e of events) assert.deepEqual(Object.keys(e).filter((k) => !['event', 'correlationId', 'at', 'count'].includes(k)), [])
})

test('I-S11: every broker callback outcome maps to an audit event and a visitor-safe error key', () => {
  const src = readFileSync(join(process.cwd(), 'lib/face/identity/broker.ts'), 'utf8')
  const union = src.slice(src.indexOf("| 'SIGNED_IN'"), src.indexOf("'SUBJECT_MISMATCH'") + 18)
  const outcomes = [...union.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]).sort()
  assert.deepEqual(Object.keys(CALLBACK_AUDIT).sort(), outcomes)
  for (const v of Object.values(CALLBACK_AUDIT)) assert.match(v.event, /^auth\.signin\./)
})

test('I-S12: nothing is activated -- broker off, fixtures off, no session store outside tests, no client import', () => {
  assert.equal(BROKER_INTEGRATION_ENABLED, false)
  assert.equal(FIXTURE_IDENTITY_ENABLED, false)
  const offenders: string[] = []
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n)
      if (n === 'node_modules' || n.startsWith('.')) continue
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(ts|tsx)$/.test(n) && !n.endsWith('.test.ts')) {
        const s = readFileSync(p, 'utf8')
        const imports = [...s.matchAll(/^\s*import[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1])
        if (imports.some((i) => /session\.testDoubles/.test(i))) offenders.push(`${p}: imports test doubles`)
        const importsSession = imports.some((i) => /(identity\/|^\.\/)session(\.ts)?$/.test(i))
        if (importsSession && /^['"]use client['"]/m.test(s)) offenders.push(`${p}: client import`)
        if (importsSession && !p.includes('lib/face/identity/')) offenders.push(`${p}: wired outside identity (not authorised in C03-0)`)
      }
    }
  }
  for (const d of ['app', 'components', 'lib']) walk(join(process.cwd(), d))
  assert.deepEqual(offenders, [])
  assert.equal(SESSION_COOKIE.startsWith('__Host-'), true)
  assert.equal(SESSION_IDLE_SECONDS < SESSION_ABSOLUTE_SECONDS, true)
  assert.equal(typeof sealSessionId, 'function')
})
