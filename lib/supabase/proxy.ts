// Shared session-refresh logic, called from the real root proxy.ts.
// Follows the official @supabase/ssr pattern: refreshing the session on
// every request is what keeps a signed-in user signed in past token
// expiry without requiring a manual re-login.
//
// AVK-AUTH-SECURITY-CLOSURE-01: every auth-cookie write goes through
// Platform's cookie policy (30-day cap, Lax, host-only, Secure on https) and
// any response that writes one is `private, no-store` -- see sessionRefresh.ts.
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { refreshSession } from './sessionRefresh.ts'

export async function updateSession(request: NextRequest) {
  return refreshSession(request, {
    next: (req) => NextResponse.next({ request: req }),
    createServerClient,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  })
}
