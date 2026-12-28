import type { ReactNode } from 'react'
import styles from './Planned.module.css'

/** Holds the place of a module that is not built yet. */
export function Planned({ children }: { children: ReactNode }) {
  return <p className={styles.planned}>{children}</p>
}
