// Server-side Supabase client for AvatarK Platform (Server Components,
// Route Handlers, Server Actions). Reads/writes real cookies for session
// persistence -- this is what makes signed-in state work across a full
// page reload, not just within one client-side session.
//
// AVK-AUTH-SECURITY-CLOSURE-01: writes go through Platform's cookie policy
// (lib/supabase/cookiePolicy.ts): 30-day cap, Lax, host-only, Secure on https.
import { createServerClient } from '@supabase/ssr'
import { cookies, headers } from 'next/headers'
import { applyPlatformSessionCookiePolicy, secureCookiesFor } from './cookiePolicy.ts'

export async function createClient() {
  const cookieStore = await cookies()
  const secure = secureCookiesFor((await headers()).get('x-forwarded-proto'))

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, applyPlatformSessionCookiePolicy(options, secure))
            )
          } catch {
            // Called from a Server Component -- middleware/proxy handles
            // the actual session refresh in that case, so this can be
            // safely ignored here.
          }
        },
      },
    }
  )
}
