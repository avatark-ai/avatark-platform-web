import type { Metadata } from 'next'
import Link from 'next/link'
import { guardConsumerSegment } from '@/lib/release/guards'
import { worldBySlug } from '@/lib/face/registry/catalogue'
import { V3_COPY, V3_EXPLORATIONS, V3_PATHWAYS } from '@/lib/face/v3/copy'
import { BOOK_TITLE, CLASSIFICATION_LABEL, ENGINE_STAGES, resolveBookView, resolveScienceView } from '@/lib/face/v3/discoveryContracts'
import { presentAsset, requirementFor } from '@/lib/face/v3/assets'
import { UnavailableState } from '@/components/face/v3/BoundaryStates'
import { AssetFrame } from '@/components/face/v3/AssetFrame'
import { LabelGuide } from '@/components/face/v3/LabelGuide'

// AVK-FACE-V3-ENG-01 (V10): Ideas & Research. A READ-ONLY presentation seam for G-BOOK (Session B) and
// G-SCIENCE (DT4I). No book or science payload is bound in this build, so every section renders its truthful
// unavailable state. Titles, the tagline and the five Living Engine stages are verbatim G05; nothing else
// (summaries, excerpts, research questions, results) is shown, because nothing else is authorised.
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return { title: 'Ideas & Research — AvatarK', description: `${BOOK_TITLE}, Water Across Civilizations and the Applied Explorations.` }
}

const understand = V3_PATHWAYS.find((p) => p.label === 'Understand')!

export default function IdeasPage() {
  guardConsumerSegment()
  const book = resolveBookView(null)
  const science = resolveScienceView(null)
  const engine = worldBySlug('living-engine')!
  return (
    <>
      <section className="face-section" style={{ paddingBottom: 32 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-eyebrow">Ideas &amp; Research</p>
          <h1 className="face-h1">{understand.label}</h1>
          <p className="face-lede">{understand.description}</p>
          <div><LabelGuide /></div>
        </div>
      </section>

      <section className="face-section" aria-labelledby="book-title" style={{ paddingTop: 0 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
        <p className="face-v3-kicker">The book</p>
        {book.kind === 'unavailable' ? (
          <UnavailableState title={book.title} badge={book.badge} headingLevel={2} headingId="book-title">
            <p>{book.notice}</p>
            <p>Optional Living Companion is in development and not yet activated for live public sessions.</p>
          </UnavailableState>
        ) : null}
        </div>
      </section>

      <section className="face-section" aria-labelledby="water-title" style={{ paddingTop: 0 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
        <p className="face-v3-kicker">EXP-01 · {V3_EXPLORATIONS[0]!.title}</p>
        <h2 id="water-title" className="face-h2">{V3_COPY['CPY-WATER-01-TITLE']}</h2>
        <p className="face-lede">{V3_COPY['CPY-WATER-01-TAGLINE']}</p>
        <p className="face-body">{science.notice}</p>
        <ul role="list" className="face-v3-list">
          {science.domains.map((d) => (
            <li key={d.atlasId} className="face-v3-item">
              <AssetFrame presentation={presentAsset(requirementFor({ atlasId: d.atlasId })!)} fallbackLabel={d.title} />
              <h3 className="face-h3">{d.title}</h3>
              <span className="face-v3-item__meta">{CLASSIFICATION_LABEL[d.classification]}</span>
              <span><span className="face-v3-badge">Planned Content</span></span>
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
        <p className="face-v3-kicker">Principal Scientific &amp; Industrial Demonstrator</p>
        <h2 id="engine-title" className="face-h2">{engine.name}</h2>
        <ol className="face-v3-stages" aria-label={`${engine.name} stages`}>
          {ENGINE_STAGES.map((s) => (
            <li key={s.n} className={`face-v3-stage${s.n >= 4 ? ' face-v3-stage--inactive' : ''}`}>
              <span className="face-v3-stage__n" aria-hidden="true">{s.n}</span>
              <span><strong>{s.name}</strong><br /><span className="face-v3-item__meta">{s.state}</span></span>
            </li>
          ))}
        </ol>
        <div><Link className="face-btn face-btn--ghost" href={`/worlds/${engine.slug}`}>Explore {engine.name}</Link></div>
        </div>
      </section>

      <section className="face-section" aria-labelledby="exp-title" style={{ paddingTop: 0 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
        <h2 id="exp-title" className="face-h2">Applied Explorations</h2>
        <ul role="list" className="face-v3-list">
          {V3_EXPLORATIONS.map((e) => (
            <li key={e.id} className="face-v3-item">
              <span className="face-v3-item__meta">{e.id}</span>
              <h3 className="face-h3">{e.title}</h3>
              <span><span className="face-v3-badge">Planned Content</span></span>
            </li>
          ))}
        </ul>
        </div>
      </section>
    </>
  )
}
