import type { Metadata } from 'next'
import { guardConsumerSegment } from '@/lib/release/guards'
import { faceCopy } from '@/lib/face/content/faceCopy'
import { ComingSoonDestination } from '@/components/face/home/ComingSoonDestination'

// AVK-FACE-V2-C02-5: Watch. No governed film/story publication source exists yet (C02-J), so nothing is
// listed; the page states that honestly.
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return { title: 'Watch — AvatarK', description: 'Stories and films from the Living Worlds.' }
}

export default function WatchPage() {
  guardConsumerSegment()
  return (
    <ComingSoonDestination
      eyebrow="Watch"
      title="Stories from the Living Worlds"
      intro="Watch is where AvatarK's stories, films and live moments from the Living Worlds will live."
      emptyTitle="Nothing to watch yet"
      emptyText={faceCopy.watchEmpty}
      kinds={[
        { title: 'World stories', text: 'Short stories set in the Living Worlds.' },
        { title: 'Films', text: 'Longer cinematic works, with the context behind them.' },
        { title: 'Live moments', text: 'Broadcasts you can watch as they happen.' },
      ]}
    />
  )
}
