// AVK-AUTH-SECURITY-CLOSURE-01: browser-side auth-cookie writes for Platform.
//
// Without explicit cookie methods, @supabase/ssr's browser client writes
// document.cookie with Max-Age 400 days and no Secure. Platform's browser client
// writes the full session (sign-in, refresh, sign-out) as well as the PKCE
// verifier, so these methods apply the same rules as the server
// (lib/supabase/cookiePolicy.ts): Max-Age <= 30 days, removals stay removals,
// SameSite=Lax, Path=/, host-only, Secure on https. HttpOnly cannot be set from
// JavaScript. Values are URI-encoded/decoded like the `cookie` package @supabase/ssr uses.
import { cappedMaxAge, isCookieRemoval } from './cookiePolicy.ts'

interface BrowserCookieWrite {
  name: string
  value: string
  options?: { maxAge?: number; expires?: Date; domain?: string; path?: string; sameSite?: unknown; secure?: boolean }
}

const NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/

/** The exact `document.cookie` assignment for one write (pure; exported for tests). */
export function browserCookieAssignment(write: BrowserCookieWrite, secure: boolean, nowMs = Date.now()): string | null {
  if (!NAME.test(write.name)) return null
  const o = write.options ?? {}
  const maxAge = isCookieRemoval(o, nowMs) ? 0 : cappedMaxAge(o, nowMs)
  return `${write.name}=${encodeURIComponent(write.value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure ? '; Secure' : ''}`
}

export function parseDocumentCookie(raw: string): { name: string; value: string }[] {
  if (!raw) return []
  return raw
    .split(/;\s*/)
    .filter(Boolean)
    .map((pair) => {
      const i = pair.indexOf('=')
      const name = i === -1 ? pair : pair.slice(0, i)
      const rawValue = i === -1 ? '' : pair.slice(i + 1)
      let value = rawValue
      try {
        value = decodeURIComponent(rawValue)
      } catch {
        // keep the raw value, as the `cookie` package does
      }
      return { name, value }
    })
}

/**
 * Cookie methods for createBrowserClient: the 30-day rule for every browser-side
 * auth-cookie write. `document`/`location` are resolved lazily, so creating the
 * client during a server render stays harmless (no cookies, no writes).
 */
export function cappedBrowserCookieMethods(doc?: { cookie: string }, protocol?: string) {
  const resolveDoc = () => doc ?? (typeof document === 'undefined' ? null : document)
  const isSecure = () => (protocol ?? (typeof location === 'undefined' ? '' : location.protocol)) === 'https:'
  return {
    getAll() {
      const d = resolveDoc()
      return d ? parseDocumentCookie(d.cookie) : []
    },
    setAll(writes: BrowserCookieWrite[]) {
      const d = resolveDoc()
      if (!d) return
      const secure = isSecure()
      for (const w of writes) {
        const assignment = browserCookieAssignment(w, secure)
        if (assignment) d.cookie = assignment
      }
    },
  }
}
