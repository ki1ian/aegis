import { useNow } from '../time/now.ts'

export function Clock({ className }: { className: string }) {
  const now = new Date(useNow())

  return (
    <time dateTime={now.toISOString()} className={className}>
      {now.toLocaleTimeString()}
    </time>
  )
}
