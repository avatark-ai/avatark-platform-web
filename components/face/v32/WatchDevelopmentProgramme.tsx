import Link from 'next/link'
import { developmentProgramme } from '@/lib/face/catalog/watchDevelopment'

// AVK-FACE-V32 FC23: the four-world development programme beneath the governed catalogue. Living Forest reflects
// the certified CinemaK in-development records; the other three are untitled programme candidates. No entry is
// playable and none names a title (titles await catalogue authority). Links go to the world pages only.
export function WatchDevelopmentProgramme() {
  const worlds = developmentProgramme()
  return (
    <section className="face-container face-v32-programme" aria-labelledby="programme-title" data-testid="watch-development-programme">
      <h2 id="programme-title" className="face-v32-programme__title">In development</h2>
      <p className="face-v32-programme__lede">Stories and films are being developed for four Living Worlds. Nothing here can be watched yet; titles appear once they are confirmed for the catalogue.</p>
      <ul role="list" className="face-v32-programme__grid">
        {worlds.map((w) => (
          <li key={w.slug} className="face-v32-programme__card" data-programme-world={w.slug} data-programme-status={w.status}>
            <span className="face-v32-programme__status">{w.status === 'IN_DEVELOPMENT' ? 'In development' : 'Programme candidate'}</span>
            <h3 className="face-v32-programme__name">{w.name}</h3>
            <p className="face-v32-programme__line">{w.line}</p>
            <div><span className="face-badge face-badge--planned">Not available to watch</span></div>
            <Link className="face-v32-programme__link" href={`/worlds/${w.slug}`} aria-label={`Explore ${w.name}`}>Explore the world<span aria-hidden="true">&nbsp;→</span></Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
