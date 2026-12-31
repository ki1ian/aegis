import styles from './ToolSign.module.css'
import { lettersOf, toolOf } from './tools.ts'

/** Shows at a glance which tool an agent runs in. */
export function ToolSign({ source }: { source: string }) {
  const { label, sign } = toolOf(source)
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={styles.sign}
      data-letters={sign ? undefined : lettersOf(source)}
    >
      {sign && (
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <path d={sign} />
        </svg>
      )}
    </span>
  )
}
