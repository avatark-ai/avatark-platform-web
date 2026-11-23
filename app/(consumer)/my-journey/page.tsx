import type { Metadata } from 'next'
import { connection } from 'next/server'
import { guardConsumerSegment } from '@/lib/release/guards'
import { getIdentityAdapter } from '@/lib/face/identity/server'
import { selectPassportAdapter } from '@/lib/face/passport/adapter'
import { resolvePassportView } from '@/lib/face/passport/model'
import { Passport } from '@/components/face/passport/Passport'

// AVK-FACE-V2-C02-7: My Journey -> Living Passport. Always rendered per request (never cached or
// prerendered); a summary is read ONLY for an authenticated principal (never anonymous, never expired).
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
  return (
    <>
      <section className="face-section" style={{ paddingBottom: 24 }}>
        <div className="face-container" style={{ display: 'grid', gap: 12 }}>
          <p className="face-eyebrow">My Journey · Living Passport</p>
          <h1 className="face-h1">
            {view.state === 'returning' || view.state === 'authenticated-empty'
              ? `Welcome back${principal.state === 'authenticated' && principal.displayName ? `, ${principal.displayName}` : ''}`
              : 'One continuing journey'}
          </h1>
          <p className="face-lede">Where you have been, what you keep, and where to go next across the Living Worlds.</p>
        </div>
      </section>
      <div className="face-container" style={{ paddingBottom: 72 }}>
        <Passport view={view} signInHref={signInHref} />
      </div>
    </>
  )
}
