/** How long a tool ran, such as "850 ms", "1.2 s", "42 s" or "3 min 05 s". */
export function describeToolTime(ms: number | null) {
  if (ms === null) return '–'
  if (ms < 1000) return `${ms} ms`
  if (ms < 9950) return `${(ms / 1000).toFixed(1)} s`

  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds} s`
  const rest = String(seconds % 60).padStart(2, '0')
  return `${Math.floor(seconds / 60)} min ${rest} s`
}

/** The minute that began this many minutes ago. */
export function describeMinute(minutesAgo: number) {
  return minutesAgo === 1
    ? 'Last minute'
    : `${minutesAgo} to ${minutesAgo - 1} min ago`
}
