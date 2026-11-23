// AVK-FACE-V2-C02-6: link-out to the existing AvatarK Identity application (C01-E row 9).
//
// Face V2 builds no account dashboard. Account management lives in AvatarK Identity, whose only deployed
// build today is the team-only Vercel Preview of 16f03dbc (origin/identity-preview, dpl_3Cm6…). The
// planned authority auth.avatark.ai is NOT configured (no DNS, no project), so it is not used. This is an
// exact code constant: no environment variable can point account links anywhere else. Moving to
// auth-preview.avatark.ai / auth.avatark.ai is a C03 owner gate (C02-J).
import type { AccountLink } from './shellAccount.ts'

export const IDENTITY_ACCOUNT_ORIGIN = 'https://avatark-identity-web-git-identity-preview-avatark.vercel.app'

/** The four sections the Identity Preview actually serves at 16f03dbc (VERIFIED in C01-E). */
export const IDENTITY_ACCOUNT_SECTIONS = Object.freeze([
  { label: 'Overview', path: '/account' },
  { label: 'Profile', path: '/account/profile' },
  { label: 'Security', path: '/account/security' },
  { label: 'Privacy', path: '/account/privacy' },
] as const)

export function identityAccountLinks(): AccountLink[] {
  return IDENTITY_ACCOUNT_SECTIONS.map((s) => ({ label: s.label, href: `${IDENTITY_ACCOUNT_ORIGIN}${s.path}` }))
}
