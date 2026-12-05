import type { Metadata } from 'next'
import { connection } from 'next/server'
import { guardConsumerSegment } from '@/lib/release/guards'
import { getIdentityAdapter } from '@/lib/face/identity/server'
import { selectPassportAdapter } from '@/lib/face/passport/adapter'
import { resolvePassportView } from '@/lib/face/passport/model'
import { Passport } from '@/components/face/passport/Passport'
import { Continuity } from '@/components/face/passport/Continuity'
import { buildDomainAvailability, resolveContinuity } from '@/lib/face/passport/continuity'
import { BROKER_INTEGRATION_ENABLED } from '@/lib/face/identity/broker'

// AVK-FACE-V2-C02-7: My Journey -> Living Passport. Always rendered per request (never cached or
// prerendered); a summary is read ONLY for an authenticated principal (never anonymous, never expired).
// FINAL-03A A02 (owner OD-K31-2): the approved phrase "One continuing journey." appears once, as the continuity
// section's h2; the page h1 without a greeting is the page's own name, "My Journey" (no repeated heading).
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return { title: 'My Journey — AvatarK', robots: { index: false, follow: false } }
}

export default async function MyJourneyPage() {
  guardConsumerSegment()
  await connection()
  const identity = getIdentityAdapter()
  const principal = await identity.getPrincipal()
  const result = principal.state === 'authenticated' ? await selectPassportAdapter(identity).getSummary() : null
  const view = resolvePassportView(principal, result)
  const signInHref = identity.signInHref('/my-journey')
  // FINAL-03 K09: no continuity source, consent record or store is connected in this build, so nothing is read.
  const continuity = resolveContinuity({ state: view.state, consent: 'unknown', available: buildDomainAvailability(BROKER_INTEGRATION_ENABLED), sources: {} })
  return (
    <>
      <section className="face-section" style={{ paddingBottom: 24 }}>
        <div className="face-container" style={{ display: 'grid', gap: 12 }}>
          <p className="face-eyebrow">My Journey · Living Passport</p>
          <h1 className="face-h1">
            {view.state === 'returning' || view.state === 'authenticated-empty'
              ? `Welcome back${principal.state === 'authenticated' && principal.displayName ? `, ${principal.displayName}` : ''}`
              : 'My Journey'}
          </h1>
          <p className="face-lede">Where you have been, what you keep, and where to go next across the Living Worlds.</p>
        </div>
      </section>
      <div className="face-container" style={{ paddingBottom: 72 }}>
        <Passport view={view} signInHref={signInHref} />
        <Continuity views={continuity} />
      </div>
    </>
  )
}
