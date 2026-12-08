import { resolveFounderJourney, FOUNDER_LETTER } from '@/lib/face/v3/founderJourney'

// AVK-FACE-V32 FC04: consumer-scope Founder context. The four-chapter letter stays the authoritative text; the
// separate Founder Journey is shown only as its true state (in preparation) until a pinned, released payload exists.
export function FounderJourneyStatus() {
  const journey = resolveFounderJourney()
  return (
    <aside aria-labelledby="founder-journey-heading" data-testid="founder-journey-status" data-state={journey.kind} className="face-v32-founder-aside">
      <p className="face-v32-founder-aside__eyebrow">The Founder Letter</p>
      <p className="face-v32-founder-aside__text">{FOUNDER_LETTER.chapters.length} chapters, as written by AvatarK&rsquo;s founder.</p>
      <h2 id="founder-journey-heading" className="face-v32-founder-aside__title">Founder Journey</h2>
      <p className="face-v32-founder-aside__text">
        {journey.kind === 'released' ? `${journey.chapters.length} chapters.` : 'A separate account of the founder’s journey is in preparation. It will appear here once it has been reviewed and released.'}
      </p>
    </aside>
  )
}
