import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { resolvePassportView, sanitiseSummary, discoverNextFor, type PassportSummaryV0 } from './model.ts'
import { FixturePassportAdapter, PASSPORT_FIXTURES, PlatformPassportAdapter, selectPassportAdapter } from './adapter.ts'
import { FIXTURE_PERSONAS, FixtureIdentityAdapter, selectIdentityAdapter } from '../identity/adapter.ts'

// AVK-FACE-V2-C02-7: J-1..J-4 Living Passport states and privacy (C01-F).
const root = process.cwd()
const AUTH = { state: 'authenticated', displayName: 'Sample traveller', fixture: true } as const

async function viewFor(persona: (typeof FIXTURE_PERSONAS)[number]) {
  const identity = new FixtureIdentityAdapter(persona)
  const principal = await identity.getPrincipal()
  const result = principal.state === 'authenticated' ? await selectPassportAdapter(identity).getSummary() : null
  return resolvePassportView(principal, result)
}

test('J-1: every fixture persona maps to its C01-F state', async () => {
  const expected = {
    anonymous: 'anonymous', 'authenticated-empty': 'authenticated-empty', returning: 'returning', expired: 'expired',
    'projection-unavailable': 'projection-unavailable', 'not-permitted': 'not-permitted',
  } as const
  for (const p of FIXTURE_PERSONAS) assert.equal((await viewFor(p)).state, expected[p], p)
})

test('J-2: an expired session never yields personal data, even if an adapter returned a full summary', () => {
  const full = PASSPORT_FIXTURES.returning
  const v = resolvePassportView({ state: 'expired' }, full)
  assert.deepEqual(v, { state: 'expired' })
  assert.ok(!JSON.stringify(v).includes('Sample place'))
  // The expired fixture deliberately carries data: the resolver must drop it.
  assert.equal(PASSPORT_FIXTURES.expired?.kind, 'ok')
  assert.deepEqual(resolvePassportView({ state: 'expired' }, PASSPORT_FIXTURES.expired), { state: 'expired' })
})

test('J-2: anonymous visitors get editorial Discover Next only, no summary', () => {
  const v = resolvePassportView({ state: 'anonymous' }, PASSPORT_FIXTURES.returning)
  assert.equal(v.state, 'anonymous')
  assert.ok(!('summary' in v))
  if (v.state === 'anonymous') assert.ok(v.discoverNext.every((d) => d.reason === 'EDITORIAL'))
})

test('J-4: resumability is recomputed, never trusted; with no approved public WorldK origin nothing is resumable', () => {
  const forged: PassportSummaryV0 = {
    contract: 'passport-summary/0', generatedAt: '2026-11-23T00:00:00Z', fixture: false,
    continue: [
      { worldCode: 'W01', lastSeenAt: 'not-a-date', lastPlaceLabel: 'x'.repeat(500), resumeHref: 'https://evil.example/steal', resumable: true, notResumableReason: null },
      { worldCode: 'W05', lastSeenAt: null, lastPlaceLabel: null, resumeHref: null, resumable: true, notResumableReason: null },
      { worldCode: 'W99' as never, lastSeenAt: null, lastPlaceLabel: null, resumeHref: null, resumable: true, notResumableReason: null },
    ],
    places: [{ worldCode: 'W03', label: 'Not a Platform world' }, { worldCode: 'W01', label: 'Ok\u0000place' }],
    memories: { available: false, reason: 'NO_STORE' },
  }
  const s = sanitiseSummary(forged)
  assert.deepEqual(s.continue.map((c) => c.worldCode), ['W01'], 'worlds without a Platform identity are dropped')
  assert.equal(s.continue[0].resumable, false)
  assert.equal(s.continue[0].resumeHref, null)
  assert.equal(s.continue[0].notResumableReason, 'WORLD_NOT_OPEN')
  assert.equal(s.continue[0].lastSeenAt, null)
  assert.equal(s.continue[0].lastPlaceLabel!.length, 80)
  assert.deepEqual(s.places, [{ worldCode: 'W01', label: 'Okplace' }])
})

test('J-1: memories are honestly unavailable (no store exists); no checkpoint-save action exists anywhere', () => {
  for (const r of Object.values(PASSPORT_FIXTURES)) if (r?.kind === 'ok') assert.deepEqual(r.summary.memories, { available: false, reason: 'NO_STORE' })
  const offenders: string[] = []
  for (const d of ['app/(consumer)', 'components/face', 'lib/face']) {
    const walk = (dir: string) => {
      for (const n of readdirSync(dir)) {
        const p = join(dir, n)
        if (statSync(p).isDirectory()) walk(p)
        else if (/\.tsx?$/.test(n) && !n.endsWith('.test.ts')) {
          const s = readFileSync(p, 'utf8')
          if (/save checkpoint|saveCheckpoint|Save Checkpoint|method:\s*['"](POST|PUT|PATCH)['"]/i.test(s) && !p.endsWith(join('identity', 'broker.ts'))) offenders.push(relative(root, p))
        }
      }
    }
    walk(join(root, d))
  }
  assert.deepEqual(offenders, [])
})

test('J-3: Face never uses browser storage for anything (passport or otherwise)', () => {
  const offenders: string[] = []
  for (const d of ['app/(consumer)', 'components/face', 'lib/face']) {
    const walk = (dir: string) => {
      for (const n of readdirSync(dir)) {
        const p = join(dir, n)
        if (statSync(p).isDirectory()) walk(p)
        else if (/\.tsx?$/.test(n) && !n.endsWith('.test.ts')) {
          if (/localStorage|sessionStorage|indexedDB|document\.cookie|caches\.open/.test(readFileSync(p, 'utf8'))) offenders.push(relative(root, p))
        }
      }
    }
    walk(join(root, d))
  }
  assert.deepEqual(offenders, [])
})

test('J-3: My Journey renders per request and reads a summary only for authenticated principals', () => {
  const src = readFileSync(join(root, 'app/(consumer)/my-journey/page.tsx'), 'utf8')
  assert.match(src, /await connection\(\)/)
  assert.match(src, /principal\.state === 'authenticated' \? await selectPassportAdapter\(identity\)\.getSummary\(\) : null/)
})

test('fixture data is flagged and only reachable through the (gated) fixture identity', async () => {
  for (const r of Object.values(PASSPORT_FIXTURES)) if (r?.kind === 'ok') assert.equal(r.summary.fixture, true)
  assert.equal(selectPassportAdapter(selectIdentityAdapter({ FACE_FIXTURE_PERSONA: 'returning' })).kind, 'platform')
  assert.equal(selectPassportAdapter(new FixtureIdentityAdapter('returning')).kind, 'fixture')
  assert.deepEqual(await new PlatformPassportAdapter().getSummary(), { kind: 'unavailable' })
  assert.equal((await new FixturePassportAdapter('returning').getSummary()).kind, 'ok')
  // Sample place labels never claim a real (or Atlas-approved) place was visited.
  const labels = JSON.stringify(PASSPORT_FIXTURES)
  for (const real of ['Chitrakoot', 'Dandakaranya', 'Panchavati', 'Mandakini', 'Ram Ghat']) assert.ok(!labels.includes(real), real)
})

test('Discover Next: editorial for new visitors, related-by-interest (never already visited) for returning', () => {
  assert.ok(discoverNextFor(null).every((d) => d.reason === 'EDITORIAL'))
  const ret = PASSPORT_FIXTURES.returning
  const r = discoverNextFor(ret && ret.kind === 'ok' ? ret.summary : null)
  assert.ok(r.length > 0)
  assert.ok(r.every((d) => d.reason === 'RELATED_TO_VISITED' && d.worldCode !== 'W01'))
  void AUTH
})
