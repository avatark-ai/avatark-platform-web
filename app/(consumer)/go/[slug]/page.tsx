import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { guardConsumerSegment } from '@/lib/release/guards'
import { WORLDS, worldBySlug } from '@/lib/face/registry/catalogue'
import { worldView } from '@/lib/face/registry/view'
import { parseReferral } from '@/lib/face/referral'
import { THRESHOLD_WORLD_SLUGS } from '@/lib/face/threshold'
import { AVAILABILITY_EXPLANATION } from '@/lib/face/content/faceCopy'
import { Threshold } from '@/components/face/threshold/Threshold'
import { WorldArt } from '@/components/face/worlds/WorldArt'
import { AvailabilityBadge } from '@/components/face/worlds/WorldCard'

// AVK-FACE-V2-C02-8: social referral entry. Validates slug/src/campaign, ignores every other parameter,
// never redirects off-site, never enters WorldK. noindex; canonical points at the world page.
export const dynamicParams = false

export function generateStaticParams() {
  return WORLDS.map((w) => ({ slug: w.slug }))
}

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  guardConsumerSegment()
  const world = worldBySlug((await params).slug)
  if (!world) return {}
  return { title: `${world.name} — AvatarK`, robots: { index: false, follow: true }, alternates: { canonical: `/worlds/${world.slug}` } }
}

export default async function ReferralPage({ params, searchParams }: Props) {
  guardConsumerSegment()
  const referral = parseReferral((await params).slug, await searchParams)
  if (!referral) notFound()
  const { world } = referral
  if (THRESHOLD_WORLD_SLUGS.includes(world.slug)) return <Threshold world={world} referral={{ sourceLabel: referral.sourceLabel }} />
  const v = worldView(world.code)
  return (
    <section className="face-detail-hero" aria-labelledby="referral-title">
      <WorldArt code={world.code} variant="hero" showCode={false} />
      <div className="face-hero__scrim" aria-hidden="true" />
      <div className="face-container face-detail-hero__inner" style={{ paddingTop: 72, paddingBottom: 72 }}>
        <div className="face-referral" role="note" aria-label="Where you arrived from">
          <p>You arrived from {referral.sourceLabel}. This is <strong>{world.name}</strong>.</p>
          <Link className="face-link" href="/worlds">Explore all of AvatarK</Link>
        </div>
        <p className="face-eyebrow">{world.code} · Living World</p>
        <h1 id="referral-title" className="face-display">{world.name}</h1>
        <div><AvailabilityBadge label={v.availabilityLabel} tone={v.availabilityTone} /></div>
        <p className="face-lede">{AVAILABILITY_EXPLANATION[v.availabilityTone]}</p>
        <div className="face-actions">
          <Link className="face-btn face-btn--primary" href={referral.destination}>Explore {world.name}</Link>
          <Link className="face-btn face-btn--ghost" href="/worlds">All 15 Living Worlds</Link>
        </div>
      </div>
    </section>
  )
}
