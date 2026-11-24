// Browser-side Supabase client for AvatarK Platform. Uses the public
// anon key only -- safe to ship to the client, unlike a service-role key.
//
// AVK-AUTH-SECURITY-CLOSURE-01: explicit cookie methods so browser-side
// session writes use the 30-day rule (and Secure on https) instead of
// @supabase/ssr's 400-day default. See lib/supabase/browserCookies.ts.
import { createBrowserClient } from '@supabase/ssr'
import { cappedBrowserCookieMethods } from './browserCookies.ts'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: cappedBrowserCookieMethods() }
  )
}
