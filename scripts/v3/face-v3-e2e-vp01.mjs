// ====================================================================================================
// AVK-FACE-V3-ENG-02: V3-COMPATIBLE COPY of scripts/face-e2e-vp01.mjs (the original is preserved unchanged).
// Every deviation from the original, and the decision that authorises it:
//   * K-XLINK / K-3P sweep also covers /ideas and /platforms (additive coverage only).
//   * No label or expectation changes: personas, redirects, storage, framing and motion checks are byte-identical.
// Nothing else differs. No security, accessibility or regression assertion is removed or loosened.
// ====================================================================================================
// AVK-FACE-V2-VP01-K/L: browser certification extension (runs in addition to scripts/face-e2e.mjs).
//
// Local consumer-v2 `next start` server only. The fixture persona is server-side state, so the runner restarts
// the server once per persona and calls this script with `persona <name>`; `security` runs once.
//
//   FACE_E2E_MODULES=/path/node_modules node scripts/face-e2e-vp01.mjs <base> persona <name> [out.json]
//   FACE_E2E_MODULES=/path/node_modules node scripts/face-e2e-vp01.mjs <base> security [out.json]
//
// Playwright is not a repo dependency (no lockfile change). Exit 1 if any check fails.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MODULES = process.env.FACE_E2E_MODULES
if (!MODULES) { console.error('set FACE_E2E_MODULES'); process.exit(2) }
const { chromium } = createRequire(join(MODULES, 'noop.js'))('playwright')
const [BASE, MODE, ARG, OUT_ARG] = process.argv.slice(2)
const OUT = MODE === 'security' ? ARG : OUT_ARG

const results = []
const check = (id, name, pass, evidence) => {
  results.push({ id, name, pass: Boolean(pass), evidence })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}  ${name}${pass ? '' : `  -> ${JSON.stringify(evidence).slice(0, 400)}`}`)
}
const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] })

// Interacts with a page, then reports every client-side storage surface.
async function storageAfterUse(page) {
  await page.mouse.wheel(0, 2000)
  await page.waitForTimeout(300)
  const btn = page.locator('.face-account__button')
  if (await btn.count()) { await btn.click(); await page.keyboard.press('Escape') }
  return page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    idb: (await (indexedDB.databases?.() ?? Promise.resolve([]))).length,
    cookie: document.cookie,
    caches: 'caches' in window ? (await caches.keys()).length : 0,
  }))
}
const storageEmpty = (s) => s.local === 0 && s.session === 0 && s.idb === 0 && s.cookie === '' && s.caches === 0

if (MODE === 'persona') {
  const persona = ARG
  const EXPECT = {
    // journey: per-visitor journey data (visits, places); name: the signed-in display name in the greeting.
    // FINAL-03A A02 (AC-A02-1, owner OD-K31-2): the no-greeting h1 is "My Journey"; exact equality kept.
    anonymous: { h1: 'My Journey', areas: 4, account: false, journey: false, name: false },
    'authenticated-empty': { h1: /^Welcome back/, areas: 4, account: true, journey: false, name: true },
    returning: { h1: /^Welcome back/, areas: 4, account: true, journey: true, name: true },
    expired: { h1: 'My Journey', areas: 0, account: false, journey: false, name: false },
    'projection-unavailable': { h1: /^(Welcome back(, Sample traveller)?|My Journey)$/, areas: 4, account: false, journey: false, name: false },
    'not-permitted': { h1: /^(Welcome back(, Sample traveller)?|My Journey)$/, areas: 4, account: false, journey: false, name: false },
  }[persona]
  if (!EXPECT) { console.error('unknown persona'); process.exit(2) }
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp })
    const page = await ctx.newPage()
    const res = await page.goto(`${BASE}/my-journey`, { waitUntil: 'load' })
    const tag = `${persona} @${vp.width}`
    const cc = res.headers()['cache-control'] ?? ''
    check('P-1', `${tag}: /my-journey 200, private, no-store, noindex`, res.status() === 200 && /private/.test(cc) && /no-store/.test(cc) && /noindex/.test((await page.locator('meta[name="robots"]').getAttribute('content')) ?? ''), { status: res.status(), cc })
    const h1 = (await page.locator('h1').innerText()).trim()
    check('P-2', `${tag}: heading matches state`, typeof EXPECT.h1 === 'string' ? h1 === EXPECT.h1 : EXPECT.h1.test(h1), { h1 })
    // FINAL-03A A02: the approved phrase is a heading exactly once (the continuity h2), never the page h1.
    const phrase = await page.locator('main :is(h1,h2,h3,h4)', { hasText: /^\s*One continuing journey\.?\s*$/ }).evaluateAll((hs) => hs.map((h) => h.tagName))
    check('P-2b', `${tag}: "One continuing journey." is exactly one heading, the continuity h2`, JSON.stringify(phrase) === JSON.stringify(['H2']) && !/One continuing journey/.test(h1), { phrase, h1 })
    const areas = await page.locator('.face-passport__area header h2').allInnerTexts()
    const want = ['Continue My Journey', 'My Places', 'My Memories & Discoveries', 'Discover Next']
    check('P-3', `${tag}: Passport areas A-D ${EXPECT.areas ? 'present in order' : 'withheld'}`, EXPECT.areas ? JSON.stringify(areas) === JSON.stringify(want) : areas.length === 0, { areas })
    const text = await page.locator('main').innerText()
    // Journey data markers of the returning fixture (visit dates / visited rows) and the fixture display name.
    const journey = /Last visit|Visited/.test(text)
    const name = /Sample traveller/.test(text)
    check('P-4', `${tag}: journey data ${EXPECT.journey ? 'shown, labelled Sample data' : 'absent'}`, EXPECT.journey ? journey && /Sample data/.test(text) : !journey, { journey })
    check('P-4', `${tag}: display name ${EXPECT.name ? 'shown in the greeting only' : 'absent'}`, EXPECT.name ? name && /Welcome back, Sample traveller/.test(h1) : !name, { name, h1 })
    const resume = await page.locator('a', { hasText: /^Resume$/ }).count()
    const enter = await page.locator('a', { hasText: /^Enter / }).count()
    check('P-5', `${tag}: no Resume or Enter CTA (nothing is resumable or open)`, resume === 0 && enter === 0, { resume, enter })
    const acct = await page.locator('aside[aria-labelledby="account-title"]').count()
    check('P-6', `${tag}: account links ${EXPECT.account ? 'shown (authenticated)' : 'not shown'}`, (acct > 0) === EXPECT.account, { acct })
    const s = await storageAfterUse(page)
    check('K-STORE', `${tag}: no browser storage or JS-visible cookie after use`, storageEmpty(s), s)
    const links = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    const leaky = links.filter((h) => /[?&](sub|user|uid|email|token|session|avatarkid|anon)=/i.test(h ?? ''))
    check('K-ID', `${tag}: no identity-bearing query parameter on any link`, leaky.length === 0, { leaky })
    await ctx.close()
  }
}

if (MODE === 'security') {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const external = new Set()
  page.on('request', (r) => { const u = new URL(r.url()); if (u.origin !== new URL(BASE).origin && !u.protocol.startsWith('data')) external.add(u.origin) })

  // Unknown world ids and catalogue slugs: 404, never a W01 fallback.
  for (const p of ['/worlds/w99', '/worlds/LIVING-FOREST', '/worlds/living-forest%2F..', '/worlds/living-symphony/threshold', '/go/not-a-world', '/go/W01']) {
    const r = await page.goto(BASE + p, { waitUntil: 'load' })
    check('K-404', `unknown world/referral ${p} -> 404`, r.status() === 404, { status: r.status() })
  }

  // Hostile referral parameters: ignored, never reflected, never redirect, never carry identity.
  const hostile = '/go/living-forest?src=javascript:alert(1)&c=<svg/onload=alert(1)>&returnTo=https://evil.example&next=//evil.example&email=a@b.test&token=abc&sub=u1'
  const r1 = await page.goto(BASE + hostile, { waitUntil: 'load' })
  const html = await page.content()
  check('K-REF', 'hostile referral: 200 on AvatarK, no redirect off-origin', r1.status() === 200 && new URL(page.url()).origin === new URL(BASE).origin, { status: r1.status(), url: page.url() })
  check('K-REF', 'hostile referral: no payload, identity value or foreign host reflected', !/evil\.example|a@b\.test|onload=alert|javascript:alert|token=abc|sub=u1/.test(html), {})
  check('K-REF', 'unknown src falls back to "a shared link"', /a shared link/.test(await page.locator('main').innerText()), {})

  // Open redirect through sign-in: the closed broker answers 503 and links back to a safe Face path only.
  for (const n of ['https://evil.example/', '//evil.example', '/\\evil.example', '/founder', '/auth/broker/start', '/worlds?token=x']) {
    const r = await page.goto(`${BASE}/auth/broker/start?next=${encodeURIComponent(n)}`, { waitUntil: 'load' })
    const back = await page.locator('a').first().getAttribute('href')
    check('K-REDIR', `sign-in start next=${n}: 503 not-connected, return link is /my-journey`, r.status() === 503 && back === '/my-journey', { status: r.status(), back })
  }
  const cb = await page.goto(`${BASE}/auth/broker/callback?code=${'c'.repeat(32)}&state=x&iss=https://evil.example`, { waitUntil: 'load' })
  check('K-REDIR', 'callback with no transaction lands on an AvatarK page (no external hop)', new URL(page.url()).origin === new URL(BASE).origin, { status: cb.status(), url: page.url() })

  // Framing and CSP on consumer pages.
  for (const p of ['/', '/worlds/living-forest', '/my-journey', '/go/living-forest']) {
    const r = await page.goto(BASE + p, { waitUntil: 'load' })
    const h = r.headers()
    check('K-FRAME', `${p}: X-Frame-Options DENY and CSP frame-ancestors 'none'`, h['x-frame-options'] === 'DENY' && /frame-ancestors 'none'/.test(h['content-security-policy'] ?? ''), { xfo: h['x-frame-options'] })
  }

  // Cross-product links: every off-origin link on consumer pages (anonymous) is absent; nothing points at a Preview.
  const offOrigin = []
  for (const p of ['/', '/ideas', '/platforms', '/worlds', '/worlds/living-forest', '/worlds/living-forest/threshold', '/watch', '/play', '/discover', '/my-journey']) {
    await page.goto(BASE + p, { waitUntil: 'load' })
    const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.href))
    for (const h of hrefs) if (new URL(h).origin !== new URL(BASE).origin) offOrigin.push(`${p} -> ${h}`)
  }
  check('K-XLINK', 'anonymous consumer pages link to no other product or Preview host', offOrigin.length === 0, { offOrigin })
  check('K-3P', 'no third-party request on any page visited (no analytics, fonts or scripts off-origin)', external.size === 0, { external: [...external] })

  // XSS via directory search reflected from the URL.
  await page.goto(`${BASE}/worlds?q=${encodeURIComponent('<img src=x onerror="window.__x=1">')}`, { waitUntil: 'load' })
  check('K-XSS', 'directory q is rendered as text', (await page.evaluate(() => window.__x ?? null)) === null && (await page.locator('img[src="x"]').count()) === 0, {})

  // Storage on public pages.
  const s = await storageAfterUse(page)
  check('K-STORE', 'directory: no browser storage after typing/filtering', storageEmpty(s), s)

  // Reduced motion on the home hero (both canvas layers).
  const rm = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  const rp = await rm.newPage()
  await rp.addInitScript(() => { window.__raf = 0; const o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => { window.__raf++; return o(cb) } })
  await rp.goto(BASE + '/', { waitUntil: 'load' })
  await rp.waitForTimeout(2500)
  const a = await rp.evaluate(() => window.__raf)
  await rp.waitForTimeout(1000)
  const b = await rp.evaluate(() => window.__raf)
  const motions = await rp.locator('canvas').evaluateAll((cs) => cs.map((c) => c.dataset.motion))
  check('K-RM', 'home hero, reduced motion: both layers static, no animation frames requested', b - a <= 2 && motions.length === 2 && motions.every((m) => m === 'static'), { perSecond: b - a, motions })
  await rm.close()

  // Animation stops when the hero scrolls out of view (IntersectionObserver).
  const mv = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mp = await mv.newPage()
  await mp.addInitScript(() => { window.__raf = 0; const o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => { window.__raf++; return o(cb) } })
  await mp.goto(BASE + '/', { waitUntil: 'load' })
  await mp.waitForTimeout(2500)
  const r0 = await mp.evaluate(() => window.__raf); await mp.waitForTimeout(1000); const r1b = await mp.evaluate(() => window.__raf)
  await mp.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await mp.waitForTimeout(600)
  const r2 = await mp.evaluate(() => window.__raf); await mp.waitForTimeout(1000); const r3 = await mp.evaluate(() => window.__raf)
  check('K-RM', 'hero animation runs ~30 fps in view and stops off-screen', r1b - r0 >= 20 && r1b - r0 <= 40 && r3 - r2 <= 2, { inView: r1b - r0, offScreen: r3 - r2 })
  await mv.close()
  await ctx.close()
}

await browser.close()
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, mode: MODE, arg: ARG, results }, null, 2))
const failed = results.filter((r) => !r.pass).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
