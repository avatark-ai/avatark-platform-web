import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { guardTargets } from '../release/guardAst.ts'
import { THRESHOLD_WORLD_SLUGS } from './threshold.ts'
import { CONSUMER_URLS } from '../release/consumerRoutes.ts'

// AVK-FACE-V2-C02-5: OD-04 home branching, OD-06 Discover reservation, threshold scope.
const root = process.cwd()

// AVK-FACE-V3-PRD-READY-02: the gate is servesFaceConsumer() (consumer-v2 or public-discovery); the institutional
// scope still renders the V1-I homepage, and public-discovery adds OpenGraph through withFaceOpenGraph only.
test('OD-04: `/` renders the consumer home ONLY in the Face consumer scopes; the institutional homepage path is untouched', () => {
  const src = readFileSync(join(root, 'app/page.tsx'), 'utf8')
  const t = guardTargets(src, 'app/page.tsx')
  const home = t.find((x) => x.name.startsWith('default'))
  const meta = t.find((x) => x.name === 'generateMetadata')
  assert.equal(home?.firstStatement, 'if (servesFaceConsumer()) return <ConsumerHomePage />')
  assert.equal(meta?.firstStatement, "if (servesFaceConsumer()) return withFaceOpenGraph('/', consumerHomeMetadata)")
  // The V1-I section order is unchanged (AVK-UNIFICATION-03B).
  assert.match(src, /<Hero \/>\s*<FeaturedExperiences \/>\s*<WhyAvatarK \/>\s*<CanonPreview content=\{canonContent\} \/>\s*<PillarsBand \/>\s*<EcosystemPreview \/>\s*<Question \/>/)
})

test('OD-06: /discover is the Face V2 page; the Echo Discover implementation is preserved, excluded and guarded at /echo/discover', () => {
  assert.ok(existsSync(join(root, 'app/(consumer)/discover/page.tsx')))
  assert.ok(!existsSync(join(root, 'app/discover')))
  const echo = join(root, 'app/echo/discover/page.tsx')
  assert.ok(existsSync(echo))
  const src = readFileSync(echo, 'utf8')
  assert.match(src, /listEchoes|listPractices/, 'Echo Discover content intact')
  assert.equal(guardTargets(src, echo).find((x) => x.name.startsWith('default'))?.firstStatement, 'guardExcludedSegment()')
  const links = readFileSync(join(root, 'lib/echo/links.ts'), 'utf8')
  assert.match(links, /export const DISCOVER_HREF = "\/echo\/discover";/)
})

test('only the Living Forest has a threshold page, and only its exact URL is allowlisted', () => {
  assert.deepEqual([...THRESHOLD_WORLD_SLUGS], ['living-forest'])
  assert.deepEqual(CONSUMER_URLS.filter((u) => u.endsWith('/threshold')), ['/worlds/living-forest/threshold'])
})

test('the threshold animation honours reduced motion and runs a single cancellable loop', () => {
  const src = readFileSync(join(root, 'components/face/threshold/ThresholdCanvas.tsx'), 'utf8')
  assert.match(src, /prefers-reduced-motion: reduce/)
  assert.match(src, /cancelAnimationFrame\(raf\)/)
  assert.match(src, /IntersectionObserver/)
  assert.match(src, /visibilitychange/)
  assert.equal((src.match(/requestAnimationFrame\(loop\)/g) ?? []).length, 2, 'loop is (re)scheduled from exactly two sites: start() and loop()')
})
