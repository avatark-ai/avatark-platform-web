import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import {
  FACE_PREVIEW_BRANCH,
  consumerBuildRefusal,
  consumerServingRefusal,
  isAllowedPreviewHost,
  refusalResponse,
} from './previewServing.ts'
import { RELEASE_SCOPE, type ReleaseScope } from './scope.ts'

// AVK-FACE-V2-C03-1B (OD-C03-1A-R): the consumer-v2 Production refusal. Fake values only.
const CV2: ReleaseScope = 'consumer-v2'
const LOCAL = {}
const PREVIEW = { VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: FACE_PREVIEW_BRANCH }
const BRANCH_ALIAS = 'avatark-platform-web-git-preview-avk-face-v2-consumer-01-avatark.vercel.app'
const SHORTENED_ALIAS = 'avatark-platform-web-git-preview-avk-face-v2-con-a1b2c3-avatark.vercel.app'
const TRUNCATED_ALIAS = 'avatark-platform-web-git-preview-avk-face-v2-consumer-01-avatar.vercel.app' // 63 chars
const DEPLOYMENT = 'avatark-platform-web-k3j9x2m7q-avatark.vercel.app'
const PRODUCTION_HOSTS = [
  'avatark.ai',
  'www.avatark.ai',
  'next.avatark.ai',
  'avatark-platform-web.vercel.app',
  'avatark-platform-web-avatark.vercel.app',
  'avatark-platform-web-git-platform-foundation-20260714-avatark.vercel.app',
]
const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')

test('inert outside consumer-v2: institutional and platform are never refused, whatever the env or host', () => {
  for (const scope of ['institutional', 'platform'] as const) {
    for (const env of [LOCAL, PREVIEW, { VERCEL: '1', VERCEL_ENV: 'production' }, { VERCEL_TARGET_ENV: 'production' }]) {
      for (const host of [...PRODUCTION_HOSTS, '127.0.0.1:3000', null]) {
        assert.equal(consumerServingRefusal(scope, env, [host]), null, `${scope} ${JSON.stringify(env)} ${host}`)
      }
      assert.equal(consumerBuildRefusal(scope, env), null)
    }
  }
})

test('consumer-v2 serves loopback locally and the Face Preview hosts on a Face Preview runtime', () => {
  for (const h of ['127.0.0.1:3491', 'localhost:3000', '[::1]:3000', '127.0.0.1', 'LOCALHOST:3000']) {
    assert.equal(consumerServingRefusal(CV2, LOCAL, [h]), null, h)
  }
  for (const h of [BRANCH_ALIAS, SHORTENED_ALIAS, TRUNCATED_ALIAS, DEPLOYMENT]) {
    assert.equal(consumerServingRefusal(CV2, PREVIEW, [h]), null, h)
    assert.equal(consumerServingRefusal(CV2, PREVIEW, [h, h]), null, `${h} with matching X-Forwarded-Host`)
  }
})

test('R-PREV-1: a promoted consumer-v2 deployment refuses every Production domain, even with stale Preview env', () => {
  for (const h of PRODUCTION_HOSTS) {
    assert.equal(consumerServingRefusal(CV2, PREVIEW, [h]), 'host-not-allowed', h)
    assert.equal(consumerServingRefusal(CV2, LOCAL, [h]), 'host-not-allowed', h)
  }
})

test('R-PREV-1: a Production runtime refuses every host, loopback and Preview hosts included', () => {
  for (const env of [
    { VERCEL: '1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: FACE_PREVIEW_BRANCH },
    { VERCEL_ENV: 'production' },
    { VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'production', VERCEL_GIT_COMMIT_REF: FACE_PREVIEW_BRANCH },
  ]) {
    for (const h of ['127.0.0.1:3491', BRANCH_ALIAS, DEPLOYMENT]) {
      assert.equal(consumerServingRefusal(CV2, env, [h]), 'production-runtime', `${JSON.stringify(env)} ${h}`)
    }
  }
})

test('R-PREV-2: on Vercel, any branch other than the Face Preview branch, or a non-Preview env, is refused', () => {
  for (const ref of ['platform/foundation-20260714', 'release/avatark-institutional-01', 'feature/avk-ecosystem-04', 'preview/avk-face-v2-consumer-02']) {
    assert.equal(consumerServingRefusal(CV2, { ...PREVIEW, VERCEL_GIT_COMMIT_REF: ref }, [BRANCH_ALIAS]), 'vercel-wrong-branch', ref)
  }
  for (const VERCEL_ENV of ['development', '', undefined]) {
    assert.equal(consumerServingRefusal(CV2, { ...PREVIEW, VERCEL_ENV }, [BRANCH_ALIAS]), 'vercel-non-preview-runtime', String(VERCEL_ENV))
  }
})

test('fail closed on hosts: missing, spoofed, look-alike or mismatched forwarded hosts are refused', () => {
  const refused = [
    null,
    '',
    'evil.example',
    '127.0.0.1.evil.example',
    'localhost.evil.example:3000',
    'avatark-platform-web-git-preview-avk-face-v2-consumer-01-avatark.vercel.app.evil.example',
    'avatark-platform-web-git-preview-avk-face-v1-consumer-01-avatark.vercel.app',
    'avatark-platform-web-git-preview-avk-face-v2-.vercel.app',
    'avatark-platform-web-git-preview-avk-face-v2--avatark.vercel.app.example',
    'x.avatark-platform-web-k3j9x2m7q-avatark.vercel.app',
    'avatark-platform-web-k3j9x2m7-avatark.vercel.app',
    'avatark-platform-web-git-preview-avk-face-v2-x.y-avatark.vercel.app',
    'avatark-platform-web-git-preview-avk-face-v2--avatark.vercel.app.',
  ]
  for (const h of refused) assert.equal(consumerServingRefusal(CV2, PREVIEW, [h]), 'host-not-allowed', String(h))
  assert.equal(consumerServingRefusal(CV2, PREVIEW, []), 'host-not-allowed')
  assert.equal(consumerServingRefusal(CV2, PREVIEW, [BRANCH_ALIAS, 'avatark.ai']), 'host-not-allowed', 'X-Forwarded-Host must be allowed too')
  assert.equal(consumerServingRefusal(CV2, LOCAL, ['127.0.0.1:3491', 'avatark.ai']), 'host-not-allowed')
  assert.equal(isAllowedPreviewHost(BRANCH_ALIAS.toUpperCase()), true)
})

test('build time: consumer-v2 on Vercel builds only as a Preview of exactly the Face Preview branch', () => {
  assert.equal(consumerBuildRefusal(CV2, LOCAL), null, 'local certification builds are allowed (loopback-only at runtime)')
  assert.equal(consumerBuildRefusal(CV2, PREVIEW), null)
  assert.match(String(consumerBuildRefusal(CV2, { ...PREVIEW, VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'platform/foundation-20260714' })), /never build for Production/)
  assert.match(String(consumerBuildRefusal(CV2, { VERCEL_ENV: 'production' })), /never build for Production/)
  assert.match(String(consumerBuildRefusal(CV2, { ...PREVIEW, VERCEL_TARGET_ENV: 'production' })), /never build for Production/)
  for (const ref of ['platform/foundation-20260714', 'release/avatark-institutional-01', 'feature/avk-ecosystem-04', undefined]) {
    assert.match(String(consumerBuildRefusal(CV2, { ...PREVIEW, VERCEL_GIT_COMMIT_REF: ref })), /only on the Face Preview branch/, String(ref))
  }
  assert.match(String(consumerBuildRefusal(CV2, { ...PREVIEW, VERCEL_ENV: 'development' })), /only as a Preview/)
})

test('the refusal response is a fixed, content-free 503 with the security headers and no caching', async () => {
  const r = refusalResponse()
  assert.equal(r.status, 503)
  assert.equal(await r.text(), 'Service Unavailable')
  assert.equal(r.headers.get('cache-control'), 'private, no-store')
  assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow')
  assert.equal(r.headers.get('x-frame-options'), 'DENY')
})

test('wiring: the proxy checks the refusal first, with request hosts and a runtime (non-inlined) env', () => {
  const proxy = read('proxy.ts')
  const body = proxy.slice(proxy.indexOf('export async function proxy('))
  const first = body.split('\n').slice(1).find((l) => l.trim() && !l.trim().startsWith('//')) ?? ''
  assert.match(first, /^\s*if \(consumerServingRefusal\(RELEASE_SCOPE, runtimeServingEnv\(\), \[request\.headers\.get\('host'\), request\.headers\.get\('x-forwarded-host'\)\]\) !== null\) \{$/)
  assert.match(proxy, /matcher: \['\/\(\(\?!_next\/static\/\)\.\*\)'\]/, 'every page request still reaches the proxy')
  const mod = read('lib/release/previewServing.ts')
  assert.doesNotMatch(mod.replace(/\/\/.*$/gm, ''), /process\.env\.[A-Z_]/, 'no statically inlinable env reads')
})

test('wiring: pnpm build runs the release-target check before next build', () => {
  const build = JSON.parse(read('package.json')).scripts.build as string
  assert.match(build, /scripts\/assert-release-target\.ts && next build$/)
})

test('assert-release-target.ts: exit codes follow the committed scope (consumer-v2 negative controls on the Preview branch)', () => {
  const run = (env: Record<string, string>) =>
    spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/assert-release-target.ts'], {
      cwd: new URL('../../', import.meta.url),
      env: { PATH: process.env.PATH ?? '/usr/bin:/bin', ...env } as unknown as NodeJS.ProcessEnv,
      encoding: 'utf8',
    })
  // AVK-FACE-V3-PRD-READY-02: the third column is the expectation for a committed 'public-discovery' scope.
  const cases: [Record<string, string>, boolean, boolean][] = [
    [{}, true, true],
    [{ VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: FACE_PREVIEW_BRANCH }, true, false],
    [{ VERCEL: '1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'platform/foundation-20260714' }, false, true],
    [{ VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'release/avatark-institutional-01' }, false, false],
    [{ VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'release/avatark-face-v3-r1' }, false, true],
    [{ VERCEL_ENV: 'production' }, true, false],
    [{ FACE_FIXTURE_PERSONA: 'returning' }, true, false],
  ]
  for (const [env, okInConsumer, okInPublicDiscovery] of cases) {
    const r = run(env)
    const expectOk = RELEASE_SCOPE === 'consumer-v2' ? okInConsumer : RELEASE_SCOPE === 'public-discovery' ? okInPublicDiscovery : true
    assert.equal(r.status, expectOk ? 0 : 1, `${RELEASE_SCOPE} ${JSON.stringify(env)}: ${r.stdout}${r.stderr}`)
    assert.doesNotMatch(r.stdout + r.stderr, /platform\/foundation|release\/avatark|preview\/avk|returning/, 'never prints env values')
  }
})
