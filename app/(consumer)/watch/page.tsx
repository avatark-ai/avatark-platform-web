import type { Metadata } from 'next'
import { guardConsumerSegment } from '@/lib/release/guards'
import { faceCopy } from '@/lib/face/content/faceCopy'
import { ComingSoonDestination } from '@/components/face/home/ComingSoonDestination'
import { WatchCatalogue } from '@/components/face/watch/WatchCatalogue'
import { WATCH_CATALOGUE } from '@/lib/face/catalog/snapshot'
import { withFaceOpenGraph } from '@/lib/release/publicDiscovery'
import { WatchDevelopmentProgramme } from '@/components/face/v32/WatchDevelopmentProgramme'

// AVK-FACE-V2-C02-5 / C03-0: Watch. Lists the titles reconciled from the certified CinemaK and StreamK
// catalogues (lib/face/catalog); with no title it falls back to the honest empty state.
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return withFaceOpenGraph('/watch', { title: 'Watch — AvatarK', description: 'Stories and films from the Living Worlds.' })
}

export default function WatchPage() {
  guardConsumerSegment()
  return (
    <>
    <ComingSoonDestination
      eyebrow="Watch"
      title="Stories from the Living Worlds"
      intro="Watch is where AvatarK's stories, films and live moments from the Living Worlds will live."
      emptyTitle="Nothing to watch yet"
      emptyText={faceCopy.watchEmpty}
      listing={WATCH_CATALOGUE.cards.length > 0 ? <WatchCatalogue cards={WATCH_CATALOGUE.cards} /> : undefined}
      kinds={[
        { title: 'World stories', text: 'Short stories set in the Living Worlds.' },
        { title: 'Films', text: 'Longer cinematic works, with the context behind them.' },
        { title: 'Live moments', text: 'Broadcasts you can watch as they happen.' },
      ]}
    />
    {/* AVK-FACE-V32 FC23: four-world development programme (no playback, no titles). */}
    <WatchDevelopmentProgramme />
    </>
  )
}
