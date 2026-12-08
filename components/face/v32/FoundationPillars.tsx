import Link from 'next/link'
import { ECOSYSTEM_COPY, V3_PILLARS } from '@/lib/face/v3/copy'
import { PILLAR_PATHWAYS } from '@/lib/face/v3/homeStructure'
import { SectionContainer } from '@/components/foundation/Container'

// AVK-FACE-V32 FC05: the Foundation presented across all four DT4 pillars (consumer scopes only). Copy is the
// approved FINAL-02A Ecosystem headline/supporting line and the G05 pillar summaries, verbatim; destinations are the
// owner-approved OR17 pathways. The original Foundation text above and below is unchanged (FC06).
export function FoundationPillars() {
  return (
    <section aria-labelledby="foundation-pillars-heading" className="face-v32-pillars" data-testid="foundation-pillars">
      <SectionContainer>
        <p className="face-v32-pillars__eyebrow">The four pillars</p>
        <h2 id="foundation-pillars-heading" className="face-v32-pillars__title">{ECOSYSTEM_COPY.headline}</h2>
        <p className="face-v32-pillars__lede">{ECOSYSTEM_COPY.supporting}</p>
        <ul className="face-v32-pillars__grid">
          {V3_PILLARS.map((p) => (
            <li key={p.code} className="face-v32-pillar">
              <span className="face-v32-pillar__code">{p.code}</span>
              <h3 className="face-v32-pillar__name">{p.name}</h3>
              <p className="face-v32-pillar__text">{p.summary}</p>
              <Link className="face-v32-pillar__link" href={PILLAR_PATHWAYS[p.code].href} aria-label={`${p.name}: ${PILLAR_PATHWAYS[p.code].label}`}>
                {PILLAR_PATHWAYS[p.code].label}<span aria-hidden="true">&nbsp;→</span>
              </Link>
            </li>
          ))}
        </ul>
      </SectionContainer>
    </section>
  )
}
