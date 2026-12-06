import type { Metadata } from 'next'
import { InstitutionalLayout } from '@/components/foundation/InstitutionalLayout'
import { Hero } from '@/components/foundation/sections/Hero'
import { WhyAvatarK } from '@/components/foundation/sections/Gap'
import { FeaturedExperiences } from '@/components/foundation/sections/FeaturedExperiences'
import { CanonPreview } from '@/components/foundation/sections/CanonPreview'
import { PillarsBand } from '@/components/foundation/sections/PillarsBand'
import { EcosystemPreview } from '@/components/foundation/sections/EcosystemPreview'
import { Question } from '@/components/foundation/sections/Question'
import { getCanonContent } from '@/lib/content/foundation'
import { resolveSite } from '@/lib/sites/resolveSite'
import { EchoLanding } from '@/components/echo/landing/EchoLanding'
// AVK-FACE-V2-C02-5 (owner OD-04): in the consumer-v2 scope `/` is the Face V2 consumer homepage; in the
// institutional scope (the default) this file renders exactly the V1-I homepage below. AVK-FACE-V3-PRD-READY-02:
// the public-discovery scope serves the same consumer homepage (servesFaceConsumer).
import { servesFaceConsumer } from '@/lib/release/scope'
import { ConsumerHomePage, consumerHomeMetadata } from '@/components/face/home/ConsumerHomePage'
import { withFaceOpenGraph } from '@/lib/release/publicDiscovery'

export async function generateMetadata(): Promise<Metadata> {
  if (servesFaceConsumer()) return withFaceOpenGraph('/', consumerHomeMetadata)
  const site = await resolveSite()
  if (site === 'echo') {
    return {
      title: 'Echo — Every Life Leaves an Echo',
      description:
        'Learn from what another person discovered. Practice what proves useful. Leave something another life can carry.',
    }
  }
  return {
    title: 'AvatarK — The Architecture of Becoming',
    description:
      'Learn from real lives. Transform wisdom into practice. Leave an Echo worth carrying forward. The institutional home of the AvatarK ecosystem.',
  }
}

export default async function Home() {
  if (servesFaceConsumer()) return <ConsumerHomePage />
  const site = await resolveSite()
  if (site === 'echo') {
    return <EchoLanding />
  }

  const canonContent = getCanonContent()

  return (
    <InstitutionalLayout>
      {/* AVK-UNIFICATION-03B (SITE-ARCHITECTURE-V3 §4): owner-directed order. EchoIntro,
          LivingWorldsBand and FinalCta leave this render only; their files stay one gate (D-U03-12). */}
      <Hero />
      <FeaturedExperiences />
      <WhyAvatarK />
      <CanonPreview content={canonContent} />
      <PillarsBand />
      <EcosystemPreview />
      <Question />
    </InstitutionalLayout>
  )
}
