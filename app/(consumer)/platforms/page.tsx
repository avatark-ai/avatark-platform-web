import type { Metadata } from 'next'
import Link from 'next/link'
import { guardConsumerSegment } from '@/lib/release/guards'
import { ECOSYSTEM_COPY, V3_PATHWAYS, V3_PILLARS } from '@/lib/face/v3/copy'
import { withFaceOpenGraph } from '@/lib/release/publicDiscovery'
import { PATHWAY_HREFS, PILLAR_PATHWAYS } from '@/lib/face/v3/homeStructure'

// AVK-FACE-V3-ENG-01 (V08) / FINAL-02A H11: the consumer "Ecosystem" primary destination. Shows ONLY the four DT4 pillars and
// their platforms exactly as frozen in G05 §1.2 item 3, plus the four visitor pathways (CPY-PATH-01). No
// platform is linked out (K-XLINK: anonymous consumer pages link to no other product or Preview host).
// OWNER-REVIEW-01: this is the single Ecosystem destination; it no longer links to the V1-I `/ecosystem` page.
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return withFaceOpenGraph('/platforms', { title: 'Ecosystem — AvatarK', description: ECOSYSTEM_COPY.supporting })
}

export default function PlatformsPage() {
  guardConsumerSegment()
  return (
    <>
      <section className="face-section" style={{ paddingBottom: 32 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-eyebrow">Ecosystem</p>
          {/* FINAL-02A (OA-4): approved headline and supporting copy, verbatim */}
          <h1 className="face-h1">{ECOSYSTEM_COPY.headline}</h1>
          <p className="face-lede">{ECOSYSTEM_COPY.supporting}</p>
        </div>
      </section>

      <section aria-label="Four pillars">
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
        <ul role="list" className="face-v3-list face-v3-pillars" data-copy="OA4-approved">
          {V3_PILLARS.map((p) => (
            <li key={p.code} className="face-v3-item">
              <span className="face-v3-item__meta">{p.code}</span>
              <h2 className="face-h3">{p.name}</h2>
              <p className="face-body">{p.summary}</p>
              <p className="face-v3-item__meta">{p.platforms.join(' · ')}</p>
              {/* OR17: the pillar's pathway into the product (same-origin destination only). */}
              <Link className="face-v3-pathway__link" href={PILLAR_PATHWAYS[p.code].href} aria-label={`${p.name}: ${PILLAR_PATHWAYS[p.code].label}`}>{PILLAR_PATHWAYS[p.code].label}<span aria-hidden="true"> →</span></Link>
            </li>
          ))}
        </ul>
        </div>
      </section>

      {/* FINAL-02A (OA-5): WorldK is a cross-pillar experiential environment, not a fifth pillar. No WorldK host is linked (K-XLINK); OR17 adds the same-origin Living Worlds pathway. */}
      <section className="face-section" aria-labelledby="worldk-title">
        <div className="face-container"><div className="face-panel face-v3-worldk">
          <p className="face-eyebrow">Across all four pillars</p>
          <h2 id="worldk-title" className="face-h2">{ECOSYSTEM_COPY.worldkTitle}</h2>
          <p className="face-lede">{ECOSYSTEM_COPY.worldkHeadline}</p>
          <p className="face-body">{ECOSYSTEM_COPY.worldkBody}</p>
          <Link className="face-v3-pathway__link" href={PILLAR_PATHWAYS.WorldK.href} aria-label={`${ECOSYSTEM_COPY.worldkTitle}: ${PILLAR_PATHWAYS.WorldK.label}`}>{PILLAR_PATHWAYS.WorldK.label}<span aria-hidden="true"> →</span></Link>
        </div></div>
      </section>

      <section className="face-section" aria-labelledby="pathways-title">
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
        <h2 id="pathways-title" className="face-h2">Ways in</h2>
        <ul role="list" className="face-v3-pathways" data-copy="G05-frozen">
          {V3_PATHWAYS.map((p) => (
            <li key={p.label} className="face-v3-pathway">
              <Link className="face-v3-pathway__link" href={PATHWAY_HREFS[p.label]}><strong>{p.label}</strong></Link>
              <span className="face-body">{p.description}</span>
            </li>
          ))}
        </ul>
        {/* OWNER-REVIEW-01 OR03/OR07: the link to the V1-I /ecosystem overview is removed here. That page carries the
            superseded architecture vocabulary (Echo, PrometheusK, GameK, SetpointK) and would be a second Ecosystem
            destination; its URL still resolves (historical continuity); retirement or redirect is an owner decision. */}
        </div>
      </section>
    </>
  )
}
