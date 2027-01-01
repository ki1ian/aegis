import type { MouseEvent, ReactNode } from 'react'
import { needsAttention } from '../agents/states.ts'
import { addressOf, switchScreen, type Screen } from '../layout/page.ts'
import { useLive } from '../live/store.ts'
import styles from './NavBar.module.css'

/** Drawn as lines on a square of 24 by 24. */
const ITEMS: { screen: Screen; label: string; icon: string }[] = [
  { screen: 'agents', label: 'Agents', icon: 'M4 6h16M4 12h16M4 18h16' },
  {
    screen: 'attention',
    label: 'Attention',
    icon: 'M12 4 21 20H3ZM12 10v5M12 17.3v.2',
  },
  {
    screen: 'map',
    label: 'Map',
    icon: 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6.6 7.3l3 2.7M14.6 10.6l2.7-2.4M13.8 14.4l2 2.9',
  },
  { screen: 'activity', label: 'Activity', icon: 'M3 13h4l3-8 4 14 3-6h4' },
]

export function NavBar({ screen }: { screen: Screen }) {
  const attention = useLive(
    ({ agents }) =>
      Object.values(agents).filter(({ state }) => needsAttention(state)).length,
  )
  // The profile of an agent is a step below the list of agents.
  const current = screen === 'agent' ? 'agents' : screen

  return (
    <nav aria-label="Screens" className={styles.bar}>
      {ITEMS.map(({ screen: target, label, icon }) => (
        <NavLink
          key={target}
          target={target}
          isCurrent={target === current}
          icon={icon}
        >
          {label}
          {target === 'attention' && attention > 0 && (
            <strong className={styles.count}>{attention}</strong>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

interface NavLinkProps {
  target: Screen
  isCurrent: boolean
  icon: string
  children: ReactNode
}

function NavLink({ target, isCurrent, icon, children }: NavLinkProps) {
  function onClick(event: MouseEvent) {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    switchScreen(target)
  }

  return (
    <a
      href={addressOf(target)}
      aria-current={isCurrent ? 'page' : undefined}
      className={styles.link}
      onClick={onClick}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d={icon} />
      </svg>
      {children}
    </a>
  )
}
