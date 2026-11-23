// AVK-FACE-V2-C02-0: V1 institutional route parity.
//
// Fetches every one of the 25 frozen V1-I URLs (lib/release/scope.ts INSTITUTIONAL_URLS) from a
// running production server (`next start`) and hashes a normalised form of each HTML response.
//
//   node --experimental-strip-types scripts/v1-route-parity.mjs record <baseUrl>   # writes the baseline
//   node --experimental-strip-types scripts/v1-route-parity.mjs verify <baseUrl> [--skip=/]
//
// Normalisation removes ONLY build-dependent machinery, never content:
//   * <script> elements (RSC flight payload + chunk loaders; chunk ids change whenever ANY module in
//     the app changes, including V2-only modules that V1 pages never render),
//   * <link> elements (stylesheet / preload hrefs carry chunk hashes),
//   * /_next/static/<hash> asset paths inside attributes,
//   * React's generated `_R_…_` / `«…»` useId values (positional, depend on the client bundle).
// Everything inside <body> that a visitor sees -- text, element structure, class names, hrefs,
// aria attributes, inline SVG -- stays in the hashed form, so any copy or markup change fails.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { INSTITUTIONAL_URLS } from '../lib/release/scope.ts'

export const BASELINE_PATH = join(process.cwd(), 'lib/release/v1RouteParity.baseline.json')

export function normalise(html) {
  const body = html.slice(html.indexOf('<body'), html.lastIndexOf('</body>') + 7)
  return body
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*>/g, '')
    .replace(/\/_next\/static\/[^"'\s)]+/g, '/_next/static/X')
    .replace(/_R_[A-Za-z0-9_]+_/g, '_R_ID_')
    .replace(/«[^»]*»/g, '«ID»')
    .replace(/<!-- -->/g, '')
}

export const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex')

async function snapshot(base) {
  const out = {}
  for (const url of INSTITUTIONAL_URLS) {
    const res = await fetch(base + url, { redirect: 'manual' })
    const html = await res.text()
    out[url] = { status: res.status, sha256: sha256(normalise(html)), bytes: normalise(html).length }
  }
  return out
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href
if (isMain) {
  const [mode, base, ...rest] = process.argv.slice(2)
  const skip = new Set(rest.filter((a) => a.startsWith('--skip=')).flatMap((a) => a.slice(7).split(',')))
  if (!['record', 'verify'].includes(mode) || !base) {
    console.error('usage: v1-route-parity.mjs record|verify <baseUrl> [--skip=/a,/b]')
    process.exit(2)
  }
  const snap = await snapshot(base)
  if (mode === 'record') {
    const doc = {
      $comment: 'AVK-FACE-V2-C02-0: normalised V1-I HTML hashes recorded from an institutional-scope `next start` build of 8d61a85. Regenerate ONLY with an owner-approved V1 copy amendment.',
      sourceCommit: '8d61a85a6dcef161c0e29329cf452bee0af41253',
      routes: snap,
    }
    writeFileSync(BASELINE_PATH, JSON.stringify(doc, null, 2) + '\n')
    console.log(`recorded ${Object.keys(snap).length} routes -> ${BASELINE_PATH}`)
  } else {
    const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')).routes
    let fail = 0
    for (const url of INSTITUTIONAL_URLS) {
      if (skip.has(url)) { console.log(`SKIP  ${url}`); continue }
      const a = baseline[url], b = snap[url]
      const ok = a && a.status === b.status && a.sha256 === b.sha256
      if (!ok) fail++
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${url}  ${b.status} ${b.sha256.slice(0, 16)}${ok ? '' : `  (baseline ${a?.status} ${a?.sha256.slice(0, 16)})`}`)
    }
    console.log(`v1 route parity: ${INSTITUTIONAL_URLS.length - skip.size - fail}/${INSTITUTIONAL_URLS.length - skip.size} identical${skip.size ? `, ${skip.size} skipped` : ''}`)
    process.exit(fail ? 1 : 0)
  }
}
