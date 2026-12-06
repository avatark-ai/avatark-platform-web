import type { Metadata } from 'next'
import { guardConsumerSegment } from '@/lib/release/guards'
import { WORLD_VIEWS, parseDirectoryQuery } from '@/lib/face/registry/view'
import { WorldDirectory } from '@/components/face/worlds/WorldDirectory'
import { WorldSwitcher } from '@/components/face/worlds/WorldSwitcher'
import { WorldCard } from '@/components/face/worlds/WorldCard'
import { withFaceOpenGraph } from '@/lib/release/publicDiscovery'

// AVK-FACE-V2-C02-4: the 15-world directory (G05 D-3). Names and status come from the WorldK catalogue
// snapshot; descriptive copy only where owner-approved (OD-05).
export async function generateMetadata(): Promise<Metadata> {
  guardConsumerSegment()
  return withFaceOpenGraph('/worlds', {
    title: 'Living Worlds — AvatarK',
    description: 'Fifteen Living Worlds, from the Living Forest to the Living Sun. See what each one is and when it opens.',
  })
}

export default async function WorldsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  guardConsumerSegment()
  const initial = parseDirectoryQuery(await searchParams)
  return (
    <>
      <section className="face-section" style={{ paddingBottom: 24 }}>
        <div className="face-container" style={{ display: 'grid', gap: 16 }}>
          <p className="face-eyebrow">Worlds</p>
          <h1 className="face-h1">Fifteen Living Worlds</h1>
          <p className="face-lede">
            Each Living World is a place you can return to. Search by name or interest. Status shows honestly
            whether a world is being built or planned.
          </p>
        </div>
      </section>
      <section className="face-container" style={{ display: 'grid', gap: 24, paddingBottom: 72 }} aria-label="World directory">
        <WorldSwitcher worlds={WORLD_VIEWS} currentCode={null} />
        <WorldDirectory worlds={WORLD_VIEWS} initial={initial} cards={Object.fromEntries(WORLD_VIEWS.map((w) => [w.code, <WorldCard key={w.code} world={w} headingLevel={2} />]))} />
      </section>
    </>
  )
}
