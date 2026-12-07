import { InstitutionalHeader } from '@/components/foundation/InstitutionalHeader'
import { InstitutionalFooter } from '@/components/foundation/InstitutionalFooter'
import { PageEnter } from '@avatark/motion'
import { servesFaceConsumer } from '@/lib/release/scope'
import { ConsumerShell } from '@/components/face/shell/ConsumerShell'
import { aboutNavItems } from '@/lib/face/aboutNav'
import { AboutSubnav } from '@/components/face/shell/AboutSubnav'
import { getShellAccount } from '@/lib/face/identity/server'

// Shared shell for every institutional AvatarK.ai page (/, /foundation,
// /canon, /founder, /ecosystem, /roadmap). Owns the <main> wrapper, so
// pages only provide their sections/content, not their own layout
// scaffolding.
//
// The width primitives (SectionContainer/EditorialContainer) live in
// ./Container.tsx, not here, so a client component (e.g. Canon) can import
// just the width primitive without pulling in whatever server-only data
// loaders a given page's content needs.
//
// PageEnter gives every page's content an EMERGE/SETTLE entrance, keyed
// on route -- since each institutional page renders this layout
// independently rather than sharing one persistent Next.js layout.tsx,
// this also covers the Founder chapter-to-chapter transition for free.
//
// AVK-FACE-V31-OWNER-REVIEW-01 OR03 (owner approved): in the consumer release scopes (consumer-v2, public-discovery)
// these pages no longer run a competing institutional header/footer. They render inside the unified consumer shell
// (same primary navigation, same footer) with a light long-form reading surface and the secondary "About AvatarK"
// editorial navigation. Page content is unchanged. In the institutional scope this layout is byte-for-byte the
// V1-I shell below (V1 parity preserved).
export async function InstitutionalLayout({ children }: { children: React.ReactNode }) {
  if (servesFaceConsumer()) {
    const account = await getShellAccount()
    return (
      <ConsumerShell account={account}>
        <AboutSubnav items={aboutNavItems()} />
        <div className="face-reading flex min-w-0 flex-1 flex-col" data-shell="unified-reading" style={{ background: 'var(--paper)', color: 'var(--ink)' }}>
          <PageEnter>{children}</PageEnter>
        </div>
      </ConsumerShell>
    )
  }
  return (
    <div className="flex min-w-0 flex-1 flex-col" style={{ background: 'var(--paper)', color: 'var(--ink)' }}>
      <InstitutionalHeader />
      <main className="flex min-w-0 flex-1 flex-col">
        <PageEnter>{children}</PageEnter>
      </main>
      <InstitutionalFooter />
    </div>
  )
}
