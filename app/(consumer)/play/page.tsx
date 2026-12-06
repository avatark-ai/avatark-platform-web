import type { Metadata } from 'next'
import { guardConsumerSegment } from '@/lib/release/guards'
import { faceCopy } from '@/lib/face/content/faceCopy'
import { ComingSoonDestination } from '@/components/face/home/ComingSoonDestination'
import { withFaceOpenGraph } from '@/lib/release/publicDiscovery'

// AVK-FACE-V2-C02-5: Play. No world or game is open to visitors, so no launch action exists anywhere.
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return withFaceOpenGraph('/play', { title: 'Play — AvatarK', description: 'World journeys and games from AvatarK.' })
}

export default function PlayPage() {
  guardConsumerSegment()
  return (
    <ComingSoonDestination
      eyebrow="Play"
      title="Step in and take part"
      intro="Play is where you will enter Living Worlds, follow journeys and join games and challenges."
      emptyTitle="Nothing open to play yet"
      emptyText={faceCopy.playEmpty}
      kinds={[
        { title: 'World journeys', text: 'Enter a Living World and follow a journey through it.' },
        { title: 'Games', text: 'Games and challenges connected to the worlds.' },
        { title: 'Taking part together', text: 'Ways to join in with friends and family.' },
      ]}
    />
  )
}
