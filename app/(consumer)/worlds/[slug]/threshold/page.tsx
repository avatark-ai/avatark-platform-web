import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { guardConsumerSegment } from '@/lib/release/guards'
import { worldBySlug } from '@/lib/face/registry/catalogue'
import { THRESHOLD_WORLD_SLUGS } from '@/lib/face/threshold'
import { Threshold } from '@/components/face/threshold/Threshold'
import { withFaceOpenGraph } from '@/lib/release/publicDiscovery'

// AVK-FACE-V2-C02-5: cinematic threshold. Only worlds with an approved threshold (Living Forest) have one;
// every other slug is 404 here and denied by the proxy allowlist.
export const dynamicParams = false

export function generateStaticParams() {
  return THRESHOLD_WORLD_SLUGS.map((slug) => ({ slug }))
}

type Params = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  guardConsumerSegment()
  const world = worldBySlug((await params).slug)
  return world ? withFaceOpenGraph(`/worlds/${world.slug}/threshold`, { title: `${world.name} threshold — AvatarK` }) : {}
}

export default async function ThresholdPage({ params }: Params) {
  guardConsumerSegment()
  const { slug } = await params
  const world = THRESHOLD_WORLD_SLUGS.includes(slug) ? worldBySlug(slug) : null
  if (!world) notFound()
  return <Threshold world={world} />
}
