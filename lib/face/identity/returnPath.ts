// AVK-FACE-V2-C02-6: safe return destinations for Face V2 sign-in (C01-E §4, owner C02 §8/§10).
//
// After authentication the visitor goes back to exactly where they were heading -- never automatically
// into WorldK. A return path is accepted only if it is a same-origin path to a known Face page:
//   * `/` or an exact consumer URL (lib/release/consumerRoutes.ts), and
//   * at most the directory's own bounded query (q / interest / tier), re-serialised from a parse.
// Everything else (absolute URLs, protocol-relative, backslashes, encodings, control characters,
// /auth/*, identity-bearing keys, V1-I pages, unknown paths) collapses to the fallback.
import { CONSUMER_URLS } from '../../release/consumerRoutes.ts'
import { directoryHref, parseDirectoryQuery } from '../registry/view.ts'
import { referralDestination } from '../referral.ts'

export const RETURN_PATH_MAX = 256
const ALLOWED_PATHS = new Set<string>(['/', ...CONSUMER_URLS.filter((u) => !u.startsWith('/auth/'))])
// A referral landing returns to the world it points at (its threshold or detail), never to /go itself.
const viaReferral = (path: string) => (path.startsWith('/go/') ? referralDestination(path.slice(4)) ?? path : path)
const IDENTITY_KEYS = /(^|&)(sub|user|user_id|uid|email|token|token_hash|code|state|iss|avatarkid|anon|session|access_token|refresh_token)=/i

export function faceReturnPath(raw: string | null | undefined, fallback = '/my-journey'): string {
  if (typeof raw !== 'string') return fallback
  if (raw.length === 0 || raw.length > RETURN_PATH_MAX) return fallback
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return fallback
  if (!raw.startsWith('/') || raw.startsWith('//')) return fallback
  if (/%/.test(raw.split('?')[0])) return fallback
  const q = raw.indexOf('?')
  const path = q === -1 ? raw : raw.slice(0, q)
  const query = q === -1 ? '' : raw.slice(q + 1)
  if (raw.includes('#')) return fallback
  if (!ALLOWED_PATHS.has(path)) return fallback
  if (!query) return viaReferral(path)
  if (IDENTITY_KEYS.test(query)) return fallback
  if (path !== '/worlds') return viaReferral(path)
  return directoryHref(parseDirectoryQuery(Object.fromEntries(new URLSearchParams(query))))
}
