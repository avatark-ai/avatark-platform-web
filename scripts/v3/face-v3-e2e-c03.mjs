// AVK-FACE-V3-FINAL-02A pin moves (owner OA-2/OA-4, equal strictness, nothing removed): H-1 CTA text 'Enter Living Forest' -> 'Discover Living Forest'; href assertion unchanged. W-7 reads accessible names (mobile short labels, OA H07).
// ====================================================================================================
// AVK-FACE-V3-ENG-02: V3-COMPATIBLE COPY of scripts/face-e2e-c03.mjs (the original is preserved unchanged).
// Every deviation from the original, and the decision that authorises it:
//   * W-7: V3 primary destinations (G05 §1.2-2).
//   * H-1: the flagship CTA text is G05 CPY-HERO-04 'Enter Living Forest' (V3-OD-05); the same-origin threshold href assertion is unchanged.
//   * H-2: the threshold label is the G05 vocabulary 'Protected Preview' (V3-OD-02); the AVK-FR-026 sentence assertion is unchanged.
// Nothing else differs. No security, accessibility or regression assertion is removed or loosened.
// ====================================================================================================
// AVK-FACE-V2-C03-0: browser certification for the C03-0 tracks (runs with face-e2e.mjs and face-e2e-vp01.mjs).
//   FACE_E2E_MODULES=/path/node_modules node scripts/face-e2e-c03.mjs <base> [out.json]
// Local consumer-v2 server only. Playwright is not a repo dependency. Exit 1 if any check fails.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const { chromium } = createRequire(join(process.env.FACE_E2E_MODULES ?? '', 'noop.js'))('playwright')
const [BASE, OUT] = process.argv.slice(2)
const results = []
const check = (id, name, pass, evidence) => {
  results.push({ id, name, pass: Boolean(pass), evidence })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}  ${name}${pass ? '' : `  -> ${JSON.stringify(evidence).slice(0, 400)}`}`)
}
const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] })
const EXPECTED_TITLES = ['Adhi Yogi — Origin', 'Adhi Yogi — Remembrance', 'Adhi Yogi — Alignment', 'Adhi Yogi']
const FR_026 = 'No Living World is open to visitors yet.'

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport: vp })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error' || /hydrat/i.test(m.text())) errors.push(m.text().slice(0, 160)) })
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)))
  const t = `@${vp.width}`

  // ---------- Track F/G: Watch ----------
  await page.goto(`${BASE}/watch`, { waitUntil: 'load' })
  const list = page.locator('section[aria-labelledby="watch-list-title"]')
  const titles = await list.locator('article h3').allInnerTexts()
  check('W-1', `${t} /watch lists exactly the reconciled titles (3 paired episodes + the CinemaK-only moment)`, JSON.stringify(titles) === JSON.stringify(EXPECTED_TITLES), { titles })
  check('W-2', `${t} no duplicate episode cards`, new Set(titles).size === titles.length && titles.length === 4, { titles })
  const listText = await list.innerText()
  check('W-3', `${t} every card shows the AD-01 Set label and an honest status`, (listText.match(/Set A · Origin Stories/g) ?? []).length === 4 && (listText.match(/In development/g) ?? []).length === 3 && /Not available to watch yet/.test(listText), {})
  const links = await list.locator('a').count()
  const media = await list.locator('img, video, audio, picture, iframe').count()
  const buttons = await list.locator('button').count()
  check('W-4', `${t} no link, play button or media anywhere in the listing`, links === 0 && media === 0 && buttons === 0, { links, media, buttons })
  check('W-5', `${t} no invented duration, date, progress or description`, !/\b\d+\s?(min|mins|minutes|h|hr|hours)\b|\b(19|20)\d\d\b|progress|%|Origin opens the field/i.test(listText), { listText: listText.slice(0, 300) })
  check('W-6', `${t} Living Forest film slots and retired content are not shown`, !/cinemak-lf-film|proposed|CK-ED-01[3-7]/i.test(await page.content()), {})
  // FINAL-02A H07: compare accessible names (the mobile bar shows approved short labels; the name stays the full label).
  const nav = await page.locator(vp.width < 768 ? 'nav[aria-label="Primary (mobile)"] a' : 'nav[aria-label="Primary"] a').evaluateAll((as) => as.map((a) => a.getAttribute('aria-label') ?? a.innerText))
  check('W-7', `${t} six owner-approved primary destinations (OR04)`, JSON.stringify(nav.map((s) => s.trim())) === JSON.stringify(['Discover', 'Living Worlds', 'Watch', 'Ideas & Research', 'Ecosystem', 'My Journey']), { nav })

  // ---------- Track H: CTA -> cinematic threshold ----------
  await page.goto(`${BASE}/`, { waitUntil: 'load' })
  const cta = page.locator('a', { hasText: 'Discover Living Forest' })
  check('H-1', `${t} "Discover Living Forest" leads to the Face threshold (not WorldK)`, (await cta.count()) === 1 && (await cta.getAttribute('href')) === '/worlds/living-forest/threshold', { href: await cta.getAttribute('href').catch(() => null) })
  await page.goto(`${BASE}/worlds/living-forest/threshold`, { waitUntil: 'load' })
  const thr = await page.locator('main').innerText()
  check('H-2', `${t} threshold states the approved V1-I status AVK-FR-026 and "Protected Preview"`, thr.includes(FR_026) && /Protected Preview/.test(thr), {})
  const enter = await page.locator('main a', { hasText: /^(Enter|Resume|Play|Continue)\b/ }).count()
  const offsite = await page.locator('main a[href^="http"]').count()
  check('H-3', `${t} threshold has no Enter/Resume/Play CTA and no external link`, enter === 0 && offsite === 0, { enter, offsite })
  check('H-4', `${t} VP01's unapproved draft sentence is gone`, !thr.includes('It does not enter the world'), {})

  check('C-1', `${t} no console or hydration errors on /watch, / and the threshold`, errors.length === 0, { errors })
  await ctx.close()
}

// ---------- Track J: no secrets or Preview hosts shipped to the browser ----------
{
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  const bodies = []
  page.on('response', async (r) => { if (['script', 'document'].includes(r.request().resourceType())) { try { bodies.push([r.url(), await r.text()]) } catch {} } })
  for (const p of ['/', '/worlds', '/worlds/living-forest', '/worlds/living-forest/threshold', '/watch', '/play', '/discover', '/my-journey', '/founder']) {
    await page.goto(BASE + p, { waitUntil: 'load' })
  }
  const SECRET = /SUPABASE_SERVICE_ROLE|service_role|FACE_BROKER_CLIENT_SECRET|FACE_AUTH_TX_SECRET|client_secret|BEGIN (RSA |EC )?PRIVATE KEY|sk_live_|eyJhbGciOi/
  const leaks = bodies.filter(([, b]) => SECRET.test(b)).map(([u, b]) => `${u.split('/').pop()}: ${b.match(SECRET)[0]}`)
  check('J-1', 'no secret, private key, service-role or JWT material in any HTML or client script', leaks.length === 0, { leaks })
  // J-2a: Preview DEPLOYMENT hosts (git-branch / per-deployment URLs, the SSO-protected Identity Preview).
  // J-2b (strict, kept failing until fixed at source): ANY *.vercel.app host. C03-0 finding: the shared
  // @avatark/product-registry entry 'https://avatark-platform-web.vercel.app' reaches V1-I client chunks.
  const PREVIEW_HOST = /[a-z0-9-]+-git-[a-z0-9-]+\.vercel\.app|[a-z0-9-]+-[a-z0-9]{9}-[a-z0-9-]+\.vercel\.app/i
  const previewHosts = bodies.filter(([, b]) => PREVIEW_HOST.test(b)).map(([u, b]) => `${u.split('/').pop()}: ${b.match(PREVIEW_HOST)[0]}`)
  check('J-2a', 'no Vercel Preview-deployment host (branch/deployment URL) in any anonymous page or client script', previewHosts.length === 0, { previewHosts })
  const anyVercel = [...new Set(bodies.filter(([, b]) => /[a-z0-9-]+\.vercel\.app/i.test(b)).map(([u, b]) => `${u.split('/').pop()}: ${b.match(/[a-z0-9-]+\.vercel\.app/i)[0]}`))]
  check('J-2b', 'no *.vercel.app host at all in anonymous pages or client scripts (strict)', anyVercel.length === 0, { anyVercel })
  const catalogueInClient = bodies.filter(([u, b]) => u.includes('/_next/static/') && /cinemak-lf-film-0|recordsSha256|exportClearedProperties/.test(b)).map(([u]) => u.split('/').pop())
  check('J-3', 'the vendored catalogue JSON is server-only (not shipped in client chunks)', catalogueInClient.length === 0, { catalogueInClient })
  await ctx.close()
}

await browser.close()
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, results }, null, 2))
const failed = results.filter((r) => !r.pass).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
