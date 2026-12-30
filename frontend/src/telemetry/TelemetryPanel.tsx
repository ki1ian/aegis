import { useLive } from '../live/store.ts'
import { RateChart } from './RateChart.tsx'
import { RateTable } from './RateTable.tsx'
import { useTelemetry } from './store.ts'
import styles from './TelemetryPanel.module.css'
import { describeToolTime } from './words.ts'

/** How busy all agents are together. */
export function TelemetryPanel() {
  const telemetry = useTelemetry((data) => data.telemetry)
  const failed = useTelemetry((data) => data.failed)
  // While the connection is lost, the header says so, and nobody asks for numbers.
  const isLive = useLive((live) => live.connection === 'live')
  const problem = isLive && failed

  if (telemetry === null) {
    return (
      problem && (
        <p className={styles.note} role="status">
          The numbers could not be loaded. Trying again.
        </p>
      )
    )
  }

  const { fleet, window_minutes } = telemetry
  return (
    <div className={styles.panel}>
      <dl className={styles.readouts}>
        <div>
          <dt>Events per minute, all agents</dt>
          <dd>{fleet.events_per_minute.toLocaleString('en')}</dd>
        </div>
      </dl>
      <RateChart minutes={fleet.events_by_minute} />
      <dl className={styles.readouts}>
        <div
          title={`The median of the last ${window_minutes} minutes: half of the tools were faster, half were slower.`}
        >
          <dt>Typical tool time</dt>
          <dd>{describeToolTime(fleet.tool_time_ms)}</dd>
        </div>
        <div>
          <dt>Tool errors, {window_minutes} min</dt>
          <dd>{fleet.tool_errors.toLocaleString('en')}</dd>
        </div>
      </dl>
      <RateTable minutes={fleet.events_by_minute} />
      {problem && (
        <p className={styles.note} role="status">
          New numbers could not be loaded. Trying again.
        </p>
      )}
    </div>
  )
}
