import { useEffect } from 'react'
import { create } from 'zustand'
import { fetchAbout } from '../api/client.ts'
import { useLive } from '../live/store.ts'

/** Whether the server is a public demo, where the agents are made up and nothing can change. */
export const useDemo = create<{ isDemo: boolean }>()(() => ({ isDemo: false }))

/** Asks the server each time it is reached, because it may have been restarted as another kind. */
export function useAskIfDemo() {
  const isLive = useLive((live) => live.connection === 'live')
  useEffect(() => {
    if (!isLive) return
    fetchAbout().then(
      ({ demo }) => useDemo.setState({ isDemo: demo }),
      () => {
        // The server refuses changes by itself. This is only about not offering them.
      },
    )
  }, [isLive])
}
