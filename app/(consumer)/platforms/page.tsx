import type { Metadata } from 'next'
import Link from 'next/link'
import { guardConsumerSegment } from '@/lib/release/guards'
import { V3_PATHWAYS, V3_PILLARS } from '@/lib/face/v3/copy'

// AVK-FACE-V3-ENG-01 (V08): the consumer "Ecosystem" primary destination. Shows ONLY the four DT4 pillars and
// their platforms exactly as frozen in G05 §1.2 item 3, plus the four visitor pathways (CPY-PATH-01). No
// platform is linked out (K-XLINK: anonymous consumer pages link to no other product or Preview host); the
// full institutional overview is the protected V1-I `/ecosystem` page, linked same-origin and unchanged.
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return { title: 'Ecosystem — AvatarK', description: 'The four AvatarK pillars and their platforms.' }
}

export default function PlatformsPage() {
  guardConsumerSegment()
  return (
    <>
      <section className="face-section" style={{ paddingBottom: 32 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-eyebrow">Ecosystem</p>
          <h1 className="face-h1">Four pillars</h1>
        </div>
      </section>

      <section aria-label="DT4 pillars">
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
        <ul role="list" className="face-v3-list" data-copy="G05-frozen">
          {V3_PILLARS.map((p) => (
            <li key={p.code} className="face-v3-item">
              <h2 className="face-h3">{p.code}</h2>
              <p className="face-body">{p.summary}</p>
              <p className="face-v3-item__meta">{p.platforms.join(' · ')}</p>
            </li>
          ))}
        </ul>
        </div>
      </section>

      <section className="face-section" aria-labelledby="pathways-title">
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
        <h2 id="pathways-title" className="face-h2">Ways in</h2>
        <ul role="list" className="face-v3-pathways" data-copy="G05-frozen">
          {V3_PATHWAYS.map((p) => (
            <li key={p.label} className="face-v3-pathway">
              <strong>{p.label}</strong>
              <span className="face-body">{p.description}</span>
            </li>
          ))}
        </ul>
        <div><Link className="face-btn face-btn--ghost" href="/ecosystem">The full AvatarK ecosystem overview</Link></div>
        </div>
      </section>
    </>
  )
}
