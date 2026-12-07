import type { Metadata } from 'next'
import { StatusNote } from '@/components/face/v3/StatusNote'
import { worldEntryState } from '@/lib/face/v3/capabilityStatus'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { guardConsumerSegment } from '@/lib/release/guards'
import { WORLDS, worldBySlug } from '@/lib/face/registry/catalogue'
import { WORLD_VIEWS, worldView } from '@/lib/face/registry/view'
import { relatedWorlds } from '@/lib/face/content/discovery'
import { approvedCopy, worldDescription, NO_WORLD_OPEN_ID } from '@/lib/face/content/worldCopy'
import { AVAILABILITY_EXPLANATION, faceCopy } from '@/lib/face/content/faceCopy'
import { WorldArt } from '@/components/face/worlds/WorldArt'
import { AvailabilityBadge, WorldCard } from '@/components/face/worlds/WorldCard'
import { WorldSwitcher } from '@/components/face/worlds/WorldSwitcher'
import { WorldTabs } from '@/components/face/detail/WorldTabs'
import { WorldStoriesPanel } from '@/components/face/v3/WorldStoriesPanel'
import { worldStoriesModel } from '@/lib/face/v3/worldStories'
import { THRESHOLD_WORLD_SLUGS } from '@/lib/face/threshold'
import { withFaceOpenGraph } from '@/lib/release/publicDiscovery'

// AVK-FACE-V2-C02-4: reusable World Detail template for all 15 worlds (G05 D-5).
// Exact slugs only: unknown slugs are 404 (dynamicParams = false; proxy allowlist also denies them).
export const dynamicParams = false

export function generateStaticParams() {
  return WORLDS.map((w) => ({ slug: w.slug }))
}

type Params = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  guardConsumerSegment()
  const world = worldBySlug((await params).slug)
  if (!world) return {}
  const v = worldView(world.code)
  return withFaceOpenGraph(`/worlds/${world.slug}`, {
    title: `${world.name} — AvatarK Living Worlds`,
    description: v.summary ?? `${world.name}: ${v.availabilityLabel}.`,
  })
}

export default async function WorldDetailPage({ params }: Params) {
  guardConsumerSegment()
  const world = worldBySlug((await params).slug)
  if (!world) notFound()
  const v = worldView(world.code)
  const description = worldDescription(world.code)
  const related = relatedWorlds(world.code, WORLDS.map((w) => w.code)).map(worldView)

  const tabs = [
    {
      id: 'explore',
      label: 'Explore',
      content: (
        <div className="face-grid face-grid--2" style={{ alignItems: 'start' }}>
          <section className="face-panel" aria-labelledby="about-world">
            <h2 id="about-world">About {world.name}</h2>
            <p className="face-body">{description ?? v.summary ?? faceCopy.pendingDescription(world.name)}</p>
            {/* "WorldK is an AvatarK product." (V1-I AVK-FR-027) */}
            <p className="face-meta">{approvedCopy('AVK-FR-027')}</p>
          </section>
          <section className="face-panel" aria-labelledby="availability">
            <h2 id="availability">Availability</h2>
            <div><AvailabilityBadge label={v.availabilityLabel} tone={v.availabilityTone} /></div>
            <p className="face-body">{AVAILABILITY_EXPLANATION[v.availabilityTone]}</p>
            {!v.launchable ? <p className="face-body">{approvedCopy(NO_WORLD_OPEN_ID)}</p> : null}
            <dl className="face-dl">
              <div><dt>World</dt><dd>{world.code}</dd></div>
              <div><dt>Interests</dt><dd>{v.interests.map((i) => i.label).join(', ')}</dd></div>
            </dl>
          </section>
        </div>
      ),
    },
    {
      id: 'places',
      label: 'Places',
      content: (
        <div className="face-panel face-panel--quiet">
          <h2>Places</h2>
          <p className="face-body">{faceCopy.placesEmpty(world.name)}</p>
        </div>
      ),
    },
    {
      id: 'stories',
      label: 'Stories',
      content: (
        // AVK-FACE-WORLD-STORIES-01 (FC-W2): world-scoped only; no unscoped /watch fallback.
        <WorldStoriesPanel model={worldStoriesModel(world.slug)} />
      ),
    },
    {
      id: 'memories',
      label: 'My Memories',
      content: (
        <div className="face-panel face-panel--quiet">
          <h2>My Memories</h2>
          <p className="face-body">{faceCopy.memoriesUnavailable}</p>
          <div><Link className="face-link" href="/my-journey">Go to My Journey</Link></div>
        </div>
      ),
    },
  ] as const

  return (
    <>
      <section className="face-detail-hero" aria-labelledby="world-title">
        <WorldArt code={world.code} variant="hero" showCode={false} />
        <div className="face-hero__scrim" aria-hidden="true" />
        <div className="face-container face-detail-hero__inner">
          <nav aria-label="Breadcrumb">
            <ol role="list" className="face-breadcrumb">
              <li><Link href="/worlds">Worlds</Link></li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{world.name}</li>
            </ol>
          </nav>
          <p className="face-eyebrow">{world.code} · Living World</p>
          <h1 id="world-title" className="face-h1">{world.name}</h1>
          <div><AvailabilityBadge label={v.availabilityLabel} tone={v.availabilityTone} /></div>
          {v.summary ? <p className="face-lede">{v.summary}</p> : null}
          <div className="face-actions">
            {v.launchable && v.enterHref ? (
              <a className="face-btn face-btn--primary" href={v.enterHref} rel="noopener">Enter {world.name}</a>
            ) : (
              <StatusNote state={worldEntryState(v.availabilityLabel)}>{faceCopy.notOpenAction}</StatusNote>
            )}
            {THRESHOLD_WORLD_SLUGS.includes(world.slug) ? (
              <Link className="face-btn face-btn--ghost" href={`/worlds/${world.slug}/threshold`}>Step to the threshold</Link>
            ) : null}
          </div>
        </div>
      </section>

      <div className="face-container" style={{ display: 'grid', gap: 32, padding: '32px var(--face-gutter) 72px' }}>
        <WorldSwitcher worlds={WORLD_VIEWS} currentCode={world.code} />
        <WorldTabs label={`${world.name} sections`} tabs={tabs} />
        <section aria-labelledby="related" style={{ display: 'grid', gap: 20 }}>
          <h2 id="related" className="face-h2">Related worlds</h2>
          <ul role="list" className="face-grid face-grid--4">
            {related.map((r) => <li key={r.code}><WorldCard world={r} /></li>)}
          </ul>
        </section>
      </div>
    </>
  )
}
