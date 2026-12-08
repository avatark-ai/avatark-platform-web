import type { Metadata } from 'next'
import Link from 'next/link'
import { guardConsumerSegment } from '@/lib/release/guards'
import { worldBySlug } from '@/lib/face/registry/catalogue'
import { V3_COPY, V3_PATHWAYS } from '@/lib/face/v3/copy'
import { BOOK_TITLE, CLASSIFICATION_LABEL, ENGINE_STAGES, resolveScienceView } from '@/lib/face/v3/discoveryContracts'
import { BOOK_DESTINATIONS, BOOK_IDENTITY } from '@/lib/face/v3/bookDiscovery'
import { loadBookDiscovery } from '@/lib/face/v3/bookDiscoveryLoader'
import { EXPLORATION_STATUS, SCIENCE_DESTINATIONS, WATER_DOMAIN_DESCRIPTOR, WATER_INTRODUCTION, WATER_QUALIFICATION } from '@/lib/face/v3/scienceDiscovery'
import { PLANNED_CONTENT } from '@/lib/book/availabilityLabels'
import { presentPlacement } from '@/lib/face/v3/clearance'
import { UnavailableState } from '@/components/face/v3/BoundaryStates'
import { AssetFrame } from '@/components/face/v3/AssetFrame'
import { WorldArt } from '@/components/face/worlds/WorldArt'
import { LabelGuide } from '@/components/face/v3/LabelGuide'
import { withFaceOpenGraph } from '@/lib/release/publicDiscovery'

// AVK-FACE-V3-ENG-01 (V10): Ideas & Research. A READ-ONLY presentation seam for G-BOOK (Session B) and
// G-SCIENCE (DT4I).
// AVK-FACE-V3-FINAL-02A H14-H19: the Book is discovered through the server-only loader (integrity pin AND
// independent editorial release, both empty in this build, so the truthful unavailable state renders). The five
// Book destinations and the five Scientific Intelligence destinations are named with their honest states; none is
// a link, because none exists as a route. Nothing is bound, run or claimed.
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return withFaceOpenGraph('/ideas', { title: 'Ideas & Research — AvatarK', description: `${BOOK_TITLE}, the Scientific Atlas, Water Across Civilizations and the Applied Explorations.` })
}

const understand = V3_PATHWAYS.find((p) => p.label === 'Understand')!

export default function IdeasPage() {
  guardConsumerSegment()
  const { view: book } = loadBookDiscovery()
  const science = resolveScienceView(null)
  const engine = worldBySlug('living-engine')!
  const exp01 = EXPLORATION_STATUS[0]!
  return (
    <>
      <section className="face-section" style={{ paddingBottom: 32 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-eyebrow">Ideas &amp; Research</p>
          <h1 className="face-h1">{understand.label}</h1>
          <p className="face-lede">{understand.description}</p>
          <div><LabelGuide /></div>
          {/* AVK-FACE-V32 FC20: on-this-page navigation (same-page anchors to existing sections only). */}
          <nav aria-label="On this page">
            <ul className="face-v32-onpage">
              <li><a href="#science-title">Scientific Intelligence</a></li>
              <li><a href="#water-title">{V3_COPY['CPY-WATER-01-TITLE']}</a></li>
              <li><a href="#engine-title">{engine.name}</a></li>
              <li><a href="#exp-title">Applied Explorations</a></li>
              <li><a href="#book-title">The Book</a></li>
            </ul>
          </nav>
        </div>
      </section>

      <section className="face-section" aria-labelledby="science-title" style={{ paddingTop: 0 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-v3-kicker">DT4I</p>
          <h2 id="science-title" className="face-h2">Scientific Intelligence</h2>
          <p className="face-body">{science.notice}</p>
          <ul role="list" className="face-v3-destinations" aria-label="Scientific Intelligence destinations">
            {SCIENCE_DESTINATIONS.map((d) => (
              <li key={d.id} className="face-v3-destination" data-destination={d.id}>
                <span className="face-v3-destination__name">{d.name}</span>
                <span className="face-v3-badge">{d.availability}</span>
                {d.evidence ? <span className="face-v3-item__meta">{d.evidence}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="face-section" aria-labelledby="water-title" style={{ paddingTop: 0 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-v3-kicker">Scientific Atlas · {exp01.id} · {exp01.title}</p>
          <h2 id="water-title" className="face-h2">{V3_COPY['CPY-WATER-01-TITLE']}</h2>
          <p className="face-lede">{V3_COPY['CPY-WATER-01-TAGLINE']}</p>
          <p className="face-body" data-copy="OD-J03-intro">{WATER_INTRODUCTION}</p>
          <p className="face-v3-item__meta" data-copy="OD-J03-qualification">{WATER_QUALIFICATION}</p>
          <ul role="list" className="face-v3-list">
            {science.domains.map((d) => (
              <li key={d.atlasId} className="face-v3-item">
                <AssetFrame presentation={presentPlacement(`PL-ATLAS-WATER-${d.atlasId.slice(-3)}`)} fallbackLabel={d.title} />
                <h3 className="face-h3">{d.title}</h3>
                <span className="face-v3-item__meta">{CLASSIFICATION_LABEL[d.classification]}</span>
                <p className="face-body">{WATER_DOMAIN_DESCRIPTOR[d.atlasId]}</p>
                <span><span className="face-v3-badge">{PLANNED_CONTENT}</span></span>
                <p className="face-v3-item__meta">Connected worlds</p>
                <ul role="list" className="face-pills" aria-label={`${d.title}: connected worlds`}>
                  {d.connectedWorldSlugs.map((s) => {
                    const w = worldBySlug(s)!
                    return <li key={s} className="face-pill"><Link href={`/worlds/${w.slug}`}>{w.name}</Link></li>
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="face-section" aria-labelledby="engine-title" style={{ paddingTop: 0 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-v3-kicker">Computational Laboratory · Principal Scientific &amp; Industrial Demonstrator</p>
          <h2 id="engine-title" className="face-h2">{engine.name}</h2>
          {/* FINAL-02B J11: the Engine media slot (P1) renders only through the placement clearance gate. */}
          <div className="face-v3-engine">
            <AssetFrame presentation={presentPlacement('PL-IDEAS-ENGINE-W13')} fallbackLabel={engine.name}>
              <WorldArt code={engine.code} showCode={false} />
            </AssetFrame>
            <ol className="face-v3-stages" aria-label={`${engine.name} stages`}>
              {ENGINE_STAGES.map((s) => (
                <li key={s.n} className={`face-v3-stage${s.n >= 4 ? ' face-v3-stage--inactive' : ''}`}>
                  <span className="face-v3-stage__n" aria-hidden="true">{s.n}</span>
                  <span><strong>{s.name}</strong><br /><span className="face-v3-item__meta">{s.state}</span></span>
                </li>
              ))}
            </ol>
          </div>
          <div><Link className="face-btn face-btn--ghost" href={`/worlds/${engine.slug}`}>Explore {engine.name}</Link></div>
        </div>
      </section>

      <section className="face-section" aria-labelledby="exp-title" style={{ paddingTop: 0 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <h2 id="exp-title" className="face-h2">Applied Explorations</h2>
          <ul role="list" className="face-v3-list">
            {EXPLORATION_STATUS.map((e) => (
              <li key={e.id} className="face-v3-item" data-exploration={e.id}>
                <span className="face-v3-item__meta">{e.id}</span>
                <h3 className="face-h3">{e.title}</h3>
                <p className="face-body" data-subject={e.id}><span className="face-v3-item__meta">Subject · </span>{e.subject}</p>
                <span><span className="face-v3-badge">{PLANNED_CONTENT}</span></span>
                <span className="face-v3-item__meta">{e.evidence}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* AVK-FACE-V32 FC20: research leads; the Book (a separate editorial work) follows the research sections. */}
      <section className="face-section" aria-labelledby="book-title" style={{ paddingTop: 0 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-v3-kicker">The Book · {BOOK_IDENTITY.series}</p>
          {book.kind === 'unavailable' ? (
            <UnavailableState title={book.title} badge={book.badge} headingLevel={2} headingId="book-title">
              <p className="face-v3-book-subtitle">{BOOK_IDENTITY.subtitle}</p>
              <p>{book.notice}</p>
              <p>Optional Living Companion is in development and not yet activated for live public sessions.</p>
            </UnavailableState>
          ) : (
            <div className="face-panel face-v3-state">
              <div className="face-v3-state__head">
                <h2 id="book-title" className="face-h3">{book.title}</h2>
                <span className="face-v3-badge">{book.badge}</span>
              </div>
              <div className="face-body">
                <p className="face-v3-book-subtitle">{BOOK_IDENTITY.subtitle}</p>
                <p>{book.summary}</p>
                {book.excerpts.map((e) => (<blockquote key={e.heading}><p><strong>{e.heading}</strong></p><p>{e.text}</p></blockquote>))}
                <p>Optional Living Companion is in development and not yet activated for live public sessions.</p>
              </div>
            </div>
          )}
          <ul role="list" className="face-v3-destinations" aria-label="Book destinations">
            {BOOK_DESTINATIONS.map((d) => (
              <li key={d.id} className="face-v3-destination" data-destination={d.id}>
                <span className="face-v3-destination__name">{d.name}</span>
                <span className="face-v3-badge">{d.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
