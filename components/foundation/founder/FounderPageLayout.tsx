import { InstitutionalLayout } from '@/components/foundation/InstitutionalLayout'
import { SectionContainer } from '@/components/foundation/Container'
import { FounderPageNav } from '@/components/foundation/founder/FounderPageNav'
import { FOUNDER_CHAPTERS } from '@/components/foundation/founder/founderChapters'
import { servesFaceConsumer } from '@/lib/release/scope'
import { FounderJourneyStatus } from '@/components/face/v32/FounderJourneyStatus'

// Shared shell for all four Founder routes -- the nav rail + editorial
// reading column grid used to live inline in the single all-in-one
// /founder page; now it's genuinely reused four times identically.
// AVK-FACE-V32 FC04: in the consumer scopes the rail column also carries the Founder Journey status, and the
// reading column takes the V32 editorial typography (.face-v32-letter). Institutional scope: unchanged (V1-I).
export function FounderPageLayout({ children }: { children: React.ReactNode }) {
  if (servesFaceConsumer()) {
    return (
      <InstitutionalLayout>
        <article className="face-v32-founder">
          <SectionContainer>
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[200px_1fr] lg:gap-14">
              <div className="flex min-w-0 flex-col gap-8 lg:sticky lg:top-24 lg:self-start">
                <FounderPageNav items={FOUNDER_CHAPTERS} />
                <FounderJourneyStatus />
              </div>
              <div className="face-v32-letter max-w-[var(--editorial-width)]">{children}</div>
            </div>
          </SectionContainer>
        </article>
      </InstitutionalLayout>
    )
  }
  return (
    <InstitutionalLayout>
      <article>
        <SectionContainer>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[180px_1fr] lg:gap-12">
            <FounderPageNav items={FOUNDER_CHAPTERS} />
            <div className="max-w-[var(--editorial-width)]">{children}</div>
          </div>
        </SectionContainer>
      </article>
    </InstitutionalLayout>
  )
}
