import type { Metadata } from 'next'
import Link from 'next/link'
import { guardConsumerSegment } from '@/lib/release/guards'

// AVK-FACE-V3-PRD-READY-02 (PR39, RB-3): holding representation for links and printed codes from the earlier AvatarK
// site (/enter/<token>, /enter/done, /dashboard/<token> -> 307 here, lib/release/legacyContinuity.ts). The redirect
// never carries the token, and this page never reads, validates, stores or displays one: it makes no claim that a
// code is valid or invalid and activates no legacy identity, reflection or dashboard behaviour. Static copy only;
// noindex. Copy is a draft for owner review (PRD-READY-02 drafts/CONSUMER-COPY).
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return { title: 'A link from an earlier AvatarK — AvatarK', robots: { index: false, follow: true } }
}

export default function EntryHoldingPage() {
  guardConsumerSegment()
  return (
    <section className="face-section">
      <div className="face-container" style={{ display: 'grid', gap: 16, maxWidth: 760 }}>
        <p className="face-eyebrow">Earlier AvatarK link</p>
        <h1 className="face-h1">This link is from an earlier version of AvatarK</h1>
        <p className="face-lede">
          You followed a link or a printed code from an earlier AvatarK program. The page it opened is not part of this
          version of the site, so there is nothing to continue here.
        </p>
        <p className="face-body">The code in your link is not used by this page.</p>
        <div className="face-actions">
          <Link className="face-btn face-btn--primary" href="/">Explore AvatarK</Link>
          <Link className="face-btn face-btn--ghost" href="/discover">Discover</Link>
          <Link className="face-btn face-btn--ghost" href="/worlds">Living Worlds</Link>
        </div>
      </div>
    </section>
  )
}
