// AVK-FACE-V2-C02-5: Watch / Play / Discover entry cards. Status is stated honestly from what exists:
// no film, game or playable experience is published (C01-C X-9), while Discover links real, published
// V1-I editorial content and the world directory.
import Link from 'next/link'
import { IconDiscover, IconPlay, IconWatch } from '../icons'

const CARDS = [
  { href: '/watch', title: 'Watch', Icon: IconWatch, status: 'Nothing published yet', tone: 'planned', text: 'Stories and films from the Living Worlds will be here when they are published.' },
  { href: '/play', title: 'Play', Icon: IconPlay, status: 'Nothing open yet', tone: 'planned', text: 'World journeys and games will be here when they open to visitors.' },
  { href: '/discover', title: 'Discover', Icon: IconDiscover, status: 'Available now', tone: 'open', text: 'Explore worlds by interest and read the ideas behind AvatarK.' },
] as const

export function DestinationCards() {
  return (
    <ul role="list" className="face-grid face-grid--3">
      {CARDS.map(({ href, title, Icon, status, tone, text }) => (
        <li key={href}>
          <article className="face-card">
            <div className="face-card__body">
              <Icon width={28} height={28} style={{ color: 'var(--face-amber)' }} />
              <h3 className="face-card__title">
                <Link href={href} className="face-card__link">{title}</Link>
              </h3>
              <div><span className={`face-badge face-badge--${tone}`}>{status}</span></div>
              <p className="face-body">{text}</p>
            </div>
          </article>
        </li>
      ))}
    </ul>
  )
}
