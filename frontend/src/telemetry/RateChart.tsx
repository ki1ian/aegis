import { useState, type PointerEvent } from 'react'
import styles from './RateChart.module.css'
import { roundTop } from './scale.ts'
import { describeMinute } from './words.ts'

export interface RateProps {
  /** Events in each minute, oldest first. */
  minutes: number[]
}

/** The events of each of the last minutes as a line. The table next to it says the same. */
export function RateChart({ minutes }: RateProps) {
  const [pointedAt, setPointedAt] = useState<number | null>(null)
  const top = roundTop(Math.max(...minutes))
  const last = minutes.length - 1

  // In percent of the drawing. Every minute has a slot of the same width, its point in the middle.
  const x = (index: number) => ((index + 0.5) / minutes.length) * 100
  const y = (events: number) => (1 - events / top) * 100
  const line = minutes.map((events, i) => `${x(i)},${y(events)}`).join(' ')

  function point({ clientX, currentTarget }: PointerEvent<HTMLElement>) {
    const { left, width } = currentTarget.getBoundingClientRect()
    const index = Math.floor(((clientX - left) / width) * minutes.length)
    setPointedAt(Math.min(Math.max(index, 0), last))
  }

  const marked = pointedAt ?? last
  return (
    <div className={styles.chart} aria-hidden="true">
      <div className={styles.scale}>
        <span>{top.toLocaleString('en')}</span>
        <span>{(top / 2).toLocaleString('en')}</span>
        <span>0</span>
      </div>
      <div
        className={styles.plot}
        data-testid="plot"
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setPointedAt(null)}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points={`${x(0)},100 ${line} ${x(last)},100`} />
          <polyline points={line} />
        </svg>
        {pointedAt !== null && (
          <div className={styles.cursor} style={{ left: `${x(pointedAt)}%` }} />
        )}
        <div
          className={styles.dot}
          style={{ left: `${x(marked)}%`, top: `${y(minutes[marked])}%` }}
        />
        {pointedAt !== null && (
          <p
            className={styles.tip}
            data-side={pointedAt > last / 2 ? 'left' : 'right'}
            style={{ left: `${x(pointedAt)}%` }}
          >
            <b>{minutes[pointedAt].toLocaleString('en')}</b>{' '}
            {describeMinute(minutes.length - pointedAt)}
          </p>
        )}
      </div>
      <div className={styles.times}>
        <span>{minutes.length} min ago</span>
        <span>now</span>
      </div>
    </div>
  )
}
