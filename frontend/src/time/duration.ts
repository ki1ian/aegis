/** How long ago something was, such as "42 s", "7 min", "2 h 05 min" or "3 d 4 h". */
export function timeSince(time: string, now: number) {
  // The clocks of two computers differ a little, and nothing happened in the future.
  const seconds = Math.max(0, Math.floor((now - Date.parse(time)) / 1000))
  if (seconds < 60) return `${seconds} s`

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return `${hours} h ${String(minutes % 60).padStart(2, '0')} min`
  }
  return `${Math.floor(hours / 24)} d ${hours % 24} h`
}
