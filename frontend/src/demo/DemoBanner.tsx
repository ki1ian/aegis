import { useDemo } from './demo.ts'
import styles from './DemoBanner.module.css'

export function DemoBanner() {
  if (!useDemo((demo) => demo.isDemo)) return null
  return (
    <p className={styles.banner}>
      <strong>Demo.</strong> These agents are made up.{' '}
      <span>Look around as you like, nothing can break.</span>
    </p>
  )
}
