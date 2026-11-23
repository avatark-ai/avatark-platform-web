// AVK-FACE-V2-C02-6: the IdentityAdapter (C01-E §4). Pure module (no next/* imports): the server wrapper
// (server.ts) supplies cookies/env. Two implementations:
//   * FixtureIdentityAdapter -- local tests and the owner review build only. The persona comes from a
//     server-only env var and is honoured ONLY while FIXTURE_IDENTITY_ENABLED (a code constant) is true.
//     A persona is NEVER read from the URL, a query parameter, a header or a cookie.
//   * BrokerIdentityAdapter  -- the AvatarK Identity broker relying party, behind the disabled boundary
//     in broker.ts. With the boundary closed every visitor is anonymous and sign-in is "not connected".
import { BROKER_INTEGRATION_ENABLED, BROKER_START_PATH, brokerConfig, signInHref, type BrokerConfig } from './broker.ts'
import { identityAccountLinks } from './account.ts'
import type { ShellAccount } from './shellAccount.ts'

/** Off by default. Only the clearly labelled local C02-R owner-review commit may set it true. */
export const FIXTURE_IDENTITY_ENABLED = false as boolean

export type FacePrincipal =
  | { readonly state: 'anonymous' }
  | { readonly state: 'authenticated'; readonly displayName: string | null; readonly fixture: boolean }
  /** Session present but no longer valid. Carries NO personal data (fixes G05 defect X-6). */
  | { readonly state: 'expired' }

export const FIXTURE_PERSONAS = ['anonymous', 'authenticated-empty', 'returning', 'expired', 'projection-unavailable', 'not-permitted'] as const
export type FixturePersona = (typeof FIXTURE_PERSONAS)[number]

export interface IdentityAdapter {
  readonly kind: 'fixture' | 'broker'
  getPrincipal(): Promise<FacePrincipal>
  /** Same-origin start URL for `next`; null when sign-in is not connected in this build. */
  signInHref(next: string): string | null
  /** Whether a sign-in start route is offered at all. */
  readonly signInOffered: boolean
  /** Persona, for the fixture passport only (null for real sessions). */
  readonly persona: FixturePersona | null
}

export function isFixturePersona(v: string | undefined): v is FixturePersona {
  return typeof v === 'string' && (FIXTURE_PERSONAS as readonly string[]).includes(v)
}

export class FixtureIdentityAdapter implements IdentityAdapter {
  readonly kind = 'fixture' as const
  readonly signInOffered = true
  readonly persona: FixturePersona
  constructor(persona: FixturePersona) {
    this.persona = persona
  }
  async getPrincipal(): Promise<FacePrincipal> {
    switch (this.persona) {
      case 'anonymous':
        return { state: 'anonymous' }
      case 'expired':
        return { state: 'expired' }
      default:
        return { state: 'authenticated', displayName: 'Sample traveller', fixture: true }
    }
  }
  signInHref(next: string): string {
    // The real start route; with the broker boundary closed it answers "not connected" and returns you.
    return signInHref(next)
  }
}

export class BrokerIdentityAdapter implements IdentityAdapter {
  readonly kind = 'broker' as const
  readonly persona = null
  readonly signInOffered: boolean
  private readonly cfg: BrokerConfig | null
  private readonly readSession: () => Promise<{ userId: string; displayName: string | null } | 'expired' | null>
  constructor(cfg: BrokerConfig | null, readSession: () => Promise<{ userId: string; displayName: string | null } | 'expired' | null>) {
    this.cfg = cfg
    this.readSession = readSession
    this.signInOffered = cfg !== null
  }
  async getPrincipal(): Promise<FacePrincipal> {
    if (!this.cfg) return { state: 'anonymous' }
    const s = await this.readSession()
    if (s === 'expired') return { state: 'expired' }
    return s ? { state: 'authenticated', displayName: s.displayName, fixture: false } : { state: 'anonymous' }
  }
  signInHref(next: string): string | null {
    return this.cfg ? signInHref(next) : null
  }
}

/**
 * Chooses the adapter. Fixture only when the code constant allows it AND a valid persona is configured
 * server-side AND this is not a hosted Vercel environment; otherwise the broker adapter (closed in C02).
 */
export function selectIdentityAdapter(
  env: Record<string, string | undefined>,
  opts: { fixtureEnabled?: boolean; brokerEnabled?: boolean } = {},
): IdentityAdapter {
  const fixtureEnabled = opts.fixtureEnabled ?? FIXTURE_IDENTITY_ENABLED
  const persona = env.FACE_FIXTURE_PERSONA
  if (fixtureEnabled && !env.VERCEL && !env.VERCEL_ENV && isFixturePersona(persona)) return new FixtureIdentityAdapter(persona)
  const cfg = brokerConfig(env, opts.brokerEnabled ?? BROKER_INTEGRATION_ENABLED)
  // No server-side Face session store exists in C02 (C02-J): a configured broker still reads no session.
  return new BrokerIdentityAdapter(cfg, async () => null)
}

/** The account view the shell renders. The client appends the current path as `next`. */
export async function shellAccountFor(adapter: IdentityAdapter): Promise<ShellAccount> {
  const p = await adapter.getPrincipal()
  if (p.state === 'authenticated') return { state: 'authenticated', displayName: p.displayName, accountLinks: identityAccountLinks() }
  return { state: p.state, signInBase: adapter.signInOffered ? BROKER_START_PATH : null }
}
