import type { Metadata } from 'next'
import Link from 'next/link'
import { guardConsumerSegment } from '@/lib/release/guards'
import { INTERESTS, SPOTLIGHT_WORLD, relatedWorlds } from '@/lib/face/content/discovery'
import { WORLDS } from '@/lib/face/registry/catalogue'
import { worldView } from '@/lib/face/registry/view'
import { faceCopy } from '@/lib/face/content/faceCopy'
import { aboutNavItems } from '@/lib/face/navigation'
import { UNIFICATION_COPY } from '@/lib/content/unificationCopy'
import { WorldCard } from '@/components/face/worlds/WorldCard'
import { withFaceOpenGraph } from '@/lib/release/publicDiscovery'

// AVK-FACE-V2-C02-5 (owner OD-06): the Face V2 Discover destination. Everything listed exists: the world
// directory (by interest), and AvatarK's published V1-I pages. The legacy Echo Discover page is preserved
// at /echo/discover.
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return withFaceOpenGraph('/discover', { title: 'Discover — AvatarK', description: faceCopy.discoverIntro })
}

export default function DiscoverPage() {
  guardConsumerSegment()
  const spotlight = worldView(SPOTLIGHT_WORLD)
  const near = relatedWorlds(SPOTLIGHT_WORLD, WORLDS.map((w) => w.code), 3).map(worldView)
  return (
    <>
      <section className="face-section" style={{ paddingBottom: 32 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-eyebrow">Discover</p>
          <h1 className="face-h1">Find your way in</h1>
          <p className="face-lede">{faceCopy.discoverIntro}</p>
        </div>
      </section>

      <section className="face-container" aria-labelledby="interests-title" style={{ display: 'grid', gap: 16 }}>
        <h2 id="interests-title" className="face-h3">Explore by interest</h2>
        <ul role="list" className="face-pills">
          {INTERESTS.map((i) => (
            <li key={i.id} className="face-pill"><Link href={`/worlds?interest=${i.id}`}>{i.label}</Link></li>
          ))}
        </ul>
      </section>

      <section className="face-section" aria-labelledby="ideas-title">
        <div className="face-container" style={{ display: 'grid', gap: 20 }}>
          <div>
            <p className="face-eyebrow">The ideas behind AvatarK</p>
            <h2 id="ideas-title" className="face-h2">{UNIFICATION_COPY['AVK-U03-HH-03']}</h2>
          </div>
          <ul role="list" className="face-grid face-grid--3">
            {aboutNavItems().map((i) => (
              <li key={i.href}>
                <article className="face-card">
                  <div className="face-card__body">
                    <span className="face-badge face-badge--open">Published</span>
                    <h3 className="face-card__title"><Link href={i.href} className="face-card__link">{i.label}</Link></h3>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="face-section" aria-labelledby="horizon-title" style={{ paddingTop: 0 }}>
        <div className="face-container">
          <div className="face-section__head">
            <div>
              <p className="face-eyebrow">On the horizon</p>
              <h2 id="horizon-title" className="face-h2">{spotlight.name} and nearby worlds</h2>
            </div>
            <Link className="face-link" href="/worlds">All 15 worlds</Link>
          </div>
          <ul role="list" className="face-grid face-grid--4">
            {[spotlight, ...near].map((w) => <li key={w.code}><WorldCard world={w} /></li>)}
          </ul>
        </div>
      </section>
    </>
  )
}
