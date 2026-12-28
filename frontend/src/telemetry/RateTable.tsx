import type { RateProps } from './RateChart.tsx'
import styles from './RateTable.module.css'
import { describeMinute } from './words.ts'

/** The numbers behind the chart, for whoever cannot see it or wants to know them exactly. */
export function RateTable({ minutes }: RateProps) {
  return (
    <details className={styles.table}>
      <summary>Events per minute as a table</summary>
      <table>
        <thead>
          <tr>
            <th scope="col">Minute</th>
            <th scope="col">Events</th>
          </tr>
        </thead>
        <tbody>
          {minutes
            .map((events, index) => (
              <tr key={index}>
                <th scope="row">{describeMinute(minutes.length - index)}</th>
                <td>{events.toLocaleString('en')}</td>
              </tr>
            ))
            .reverse()}
        </tbody>
      </table>
    </details>
  )
}
