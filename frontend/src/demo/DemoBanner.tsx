import { useDemo } from './demo.ts'
import styles from './DemoBanner.module.css'

/** Tells visitors of the public demo that nothing here is real. */
export function DemoBanner() {
  if (!useDemo((demo) => demo.isDemo)) return null
  return (
    <p className={styles.banner}>
      <strong>Demo.</strong> These agents are made up. Look around as you like,
      nothing can break.
    </p>
  )
}
